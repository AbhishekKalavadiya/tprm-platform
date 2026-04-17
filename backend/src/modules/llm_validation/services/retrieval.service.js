/**
 * =============================================================================
 * Retrieval Service (LLM Validation Module)
 * =============================================================================
 *
 * BM25-based text retrieval with SOC-domain enhancements:
 *   - Synonym query expansion (socSynonyms.js)
 *   - Section-aware score boosting (socControlMapping.js)
 *   - Section-diversity enforcement
 *
 * Pipeline:
 *  1. chunk(sanitizedText) — split by section headers into overlapping chunks
 *  2. buildIndex(chunks)   — create TF-IDF index
 *  3. retrieveTopK(query, options) — expand, score, boost, diversify, return
 */

const natural = require('natural');
const { countTokens } = require('../utils/tokenCounter');
const { expandQueryWithSynonyms } = require('../utils/socSynonyms');
const { getControlFamilies, inferControlsFromText } = require('../utils/socControlMapping');

// Section-header patterns (SOC 2 control IDs, ISO Annex, markdown headers, ALL-CAPS headings)
const HEADER_RE = /^(?:\s*(?:CC|A)\d+(?:\.\d+)*|#{1,4}\s+.+|Section\s+\d+.*|[A-Z][A-Z ]{3,})\s*$/;

class RetrievalService {
    constructor(config = {}) {
        this.chunkSizeTokens = config.chunkSizeTokens || Number(process.env.LLM_VALIDATION_CHUNK_SIZE_TOKENS) || 700;
        this.overlapTokens = config.overlapTokens || Number(process.env.LLM_VALIDATION_CHUNK_OVERLAP_TOKENS) || 150;
        this.topK = config.topK || Number(process.env.LLM_VALIDATION_TOP_K_CHUNKS) || 10;
        this.minScore = config.minScore || Number(process.env.LLM_VALIDATION_BM25_MIN_SCORE) || 1.5;
        this.sectionBoost = config.sectionBoost || Number(process.env.LLM_VALIDATION_SECTION_BOOST) || 1.5;
        this.maxChunksPerSection = config.maxChunksPerSection || Number(process.env.LLM_VALIDATION_MAX_CHUNKS_PER_SECTION) || 4;
        this._tfidf = null;
        this._chunks = [];
    }

    // =========================================================================
    // Chunking (unchanged from v2)
    // =========================================================================

    /**
     * Split sanitized text into overlapping chunks with section labels.
     * @param {string} text
     * @returns {{ text: string, sectionLabel: string, tokens: number }[]}
     */
    chunk(text) {
        if (!text || !text.trim()) return [];

        const lines = text.split('\n');
        const rawSections = [];
        let currentSection = { label: '', lines: [] };

        for (const line of lines) {
            if (HEADER_RE.test(line.trim()) && line.trim().length > 0) {
                if (currentSection.lines.length > 0) {
                    rawSections.push({ ...currentSection });
                }
                currentSection = { label: line.trim(), lines: [] };
            } else {
                currentSection.lines.push(line);
            }
        }
        if (currentSection.lines.length > 0) {
            rawSections.push(currentSection);
        }

        if (rawSections.length === 0) {
            rawSections.push({ label: '', lines: text.split('\n') });
        }

        const blocks = rawSections.map(s => ({
            label: s.label,
            text: s.lines.join('\n').trim()
        })).filter(b => b.text.length > 0);

        const targetMax = this.chunkSizeTokens;
        const targetMin = 200;
        const chunks = [];
        let mergeBuffer = { label: '', text: '' };

        for (const block of blocks) {
            const blockTokens = countTokens(block.text);

            if (blockTokens > targetMax) {
                if (mergeBuffer.text) {
                    chunks.push(mergeBuffer);
                    mergeBuffer = { label: '', text: '' };
                }
                const sentences = block.text.split(/(?<=[.!?])\s+/);
                let chunk = { label: block.label, text: '' };
                for (const sent of sentences) {
                    const candidateTokens = countTokens(chunk.text + ' ' + sent);
                    if (candidateTokens > targetMax && chunk.text) {
                        chunks.push(chunk);
                        const overlapChars = this.overlapTokens * 4;
                        const overlap = chunk.text.slice(-overlapChars);
                        chunk = { label: block.label, text: overlap + ' ' + sent };
                    } else {
                        chunk.text = chunk.text ? chunk.text + ' ' + sent : sent;
                    }
                }
                if (chunk.text) chunks.push(chunk);
            } else if (countTokens(mergeBuffer.text + ' ' + block.text) < targetMin) {
                mergeBuffer.text = mergeBuffer.text ? mergeBuffer.text + '\n' + block.text : block.text;
                if (!mergeBuffer.label) mergeBuffer.label = block.label;
            } else {
                if (mergeBuffer.text) {
                    chunks.push(mergeBuffer);
                }
                mergeBuffer = { label: block.label, text: block.text };
            }
        }
        if (mergeBuffer.text) chunks.push(mergeBuffer);

        for (let i = 1; i < chunks.length; i++) {
            const prevText = chunks[i - 1].text;
            const overlapChars = this.overlapTokens * 4;
            const overlap = prevText.slice(-overlapChars);
            if (!chunks[i].text.startsWith(overlap.slice(0, 50))) {
                chunks[i].text = overlap + ' ' + chunks[i].text;
            }
        }

        return chunks.map(c => ({
            text: c.text.trim(),
            sectionLabel: c.label || '',
            tokens: countTokens(c.text)
        }));
    }

    // =========================================================================
    // BM25 Index
    // =========================================================================

    buildIndex(chunks) {
        this._chunks = chunks;
        this._tfidf = new natural.TfIdf();
        for (const chunk of chunks) {
            this._tfidf.addDocument(chunk.text);
        }
    }

    // =========================================================================
    // Query Expansion
    // =========================================================================

    /**
     * Expand a query with SOC domain synonyms.
     * @param {string} query
     * @returns {string} Expanded query
     */
    expandQuery(query) {
        return expandQueryWithSynonyms(query);
    }

    // =========================================================================
    // Retrieval (enhanced in v3)
    // =========================================================================

    /**
     * Retrieve top-K chunks for a given query with SOC-domain enhancements.
     *
     * Enhancements over v2:
     *   1. Synonym query expansion before BM25 scoring
     *   2. Section-aware score boosting when questionCategory is provided
     *   3. Section-diversity enforcement (max N chunks per section)
     *   4. Always includes chunk[0] as context anchor
     *
     * @param {string} query - Question text + vendor answer
     * @param {object} [options] - { k, questionCategory, maxChunksPerSection }
     * @returns {{ text: string, sectionLabel: string, score: number }[]}
     */
    retrieveTopK(query, options = {}) {
        if (!this._tfidf || this._chunks.length === 0) return [];

        const topK = options.k || this.topK;
        const maxPerSection = options.maxChunksPerSection || this.maxChunksPerSection;

        // Step 1: Expand query with synonyms
        const expandedQuery = this.expandQuery(query);

        // Step 2: Score all chunks with TF-IDF
        const scores = [];
        this._tfidf.tfidfs(expandedQuery, (i, measure) => {
            scores.push({ index: i, score: measure });
        });

        // Step 3: Apply section boost if questionCategory is provided
        const questionCategory = options.questionCategory;
        let controlFamilies = [];
        if (questionCategory && questionCategory !== 'General') {
            controlFamilies = getControlFamilies(questionCategory);
        }
        // Fallback: infer controls from query text if no category match
        if (controlFamilies.length === 0) {
            controlFamilies = inferControlsFromText(query);
        }

        if (controlFamilies.length > 0) {
            for (const entry of scores) {
                const label = (this._chunks[entry.index].sectionLabel || '').toUpperCase();
                const matches = controlFamilies.some(cf => label.includes(cf.toUpperCase()));
                if (matches) {
                    entry.score *= this.sectionBoost;
                }
            }
        }

        // Step 4: Sort descending by score
        scores.sort((a, b) => b.score - a.score);

        // Step 5: Filter by minimum score
        const aboveThreshold = scores.filter(s => s.score >= this.minScore);
        if (aboveThreshold.length === 0) {
            // Still include chunk[0] as context anchor even when no chunks pass threshold
            if (this._chunks.length > 0) {
                return [{
                    text: this._chunks[0].text,
                    sectionLabel: this._chunks[0].sectionLabel,
                    score: scores.find(s => s.index === 0)?.score || 0
                }];
            }
            return [];
        }

        // Step 6: Apply section-diversity enforcement
        const selected = [];
        const sectionCounts = {};

        for (const entry of aboveThreshold) {
            if (selected.length >= topK) break;

            const label = this._chunks[entry.index].sectionLabel || '(none)';
            const count = sectionCounts[label] || 0;

            if (count < maxPerSection) {
                selected.push(entry);
                sectionCounts[label] = count + 1;
            }
        }

        // Step 7: Ensure chunk[0] is included as context anchor
        const resultIndices = new Set(selected.map(r => r.index));
        if (!resultIndices.has(0) && this._chunks.length > 0) {
            selected.push({ index: 0, score: scores.find(s => s.index === 0)?.score || 0 });
        }

        // Deduplicate and map to output
        const seen = new Set();
        return selected
            .filter(r => {
                if (seen.has(r.index)) return false;
                seen.add(r.index);
                return true;
            })
            .map(r => ({
                text: this._chunks[r.index].text,
                sectionLabel: this._chunks[r.index].sectionLabel,
                score: r.score
            }));
    }
}

module.exports = RetrievalService;
