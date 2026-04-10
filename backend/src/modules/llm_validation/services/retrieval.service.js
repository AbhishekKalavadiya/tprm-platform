/**
 * =============================================================================
 * Retrieval Service (LLM Validation Module)
 * =============================================================================
 *
 * BM25-based text retrieval. No embeddings, no vector DB.
 *
 * Pipeline:
 *  1. chunk(sanitizedText) — split by section headers into overlapping chunks
 *  2. buildIndex(chunks)   — create BM25 index
 *  3. retrieveTopK(query)  — score + return best chunks
 */

const natural = require('natural');
const { countTokens } = require('../utils/tokenCounter');

// Section-header patterns (SOC 2 control IDs, ISO Annex, markdown headers, ALL-CAPS headings)
const HEADER_RE = /^(?:\s*(?:CC|A)\d+(?:\.\d+)*|#{1,4}\s+.+|Section\s+\d+.*|[A-Z][A-Z ]{3,})\s*$/;

class RetrievalService {
    constructor(config = {}) {
        this.chunkSizeTokens = config.chunkSizeTokens || Number(process.env.LLM_VALIDATION_CHUNK_SIZE_TOKENS) || 700;
        this.overlapTokens = config.overlapTokens || Number(process.env.LLM_VALIDATION_CHUNK_OVERLAP_TOKENS) || 100;
        this.topK = config.topK || Number(process.env.LLM_VALIDATION_TOP_K_CHUNKS) || 5;
        this.minScore = config.minScore || Number(process.env.LLM_VALIDATION_BM25_MIN_SCORE) || 2.0;
        this._tfidf = null;
        this._chunks = [];
    }

    // =========================================================================
    // Chunking
    // =========================================================================

    /**
     * Split sanitized text into overlapping chunks with section labels.
     * @param {string} text
     * @returns {{ text: string, sectionLabel: string, tokens: number }[]}
     */
    chunk(text) {
        if (!text || !text.trim()) return [];

        // Step 1: Split by section-header heuristics
        const lines = text.split('\n');
        const rawSections = [];
        let currentSection = { label: '', lines: [] };

        for (const line of lines) {
            if (HEADER_RE.test(line.trim()) && line.trim().length > 0) {
                // Start a new section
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

        // If no headers found, fall back to paragraph-based splitting
        if (rawSections.length === 0) {
            rawSections.push({ label: '', lines: text.split('\n') });
        }

        // Step 2: Convert sections to text blocks
        const blocks = rawSections.map(s => ({
            label: s.label,
            text: s.lines.join('\n').trim()
        })).filter(b => b.text.length > 0);

        // Step 3: Merge tiny blocks, split large blocks
        const targetMax = this.chunkSizeTokens;
        const targetMin = 200; // tokens
        const chunks = [];

        let mergeBuffer = { label: '', text: '' };

        for (const block of blocks) {
            const blockTokens = countTokens(block.text);

            if (blockTokens > targetMax) {
                // Flush merge buffer first
                if (mergeBuffer.text) {
                    chunks.push(mergeBuffer);
                    mergeBuffer = { label: '', text: '' };
                }
                // Split large block by sentences
                const sentences = block.text.split(/(?<=[.!?])\s+/);
                let chunk = { label: block.label, text: '' };
                for (const sent of sentences) {
                    const candidateTokens = countTokens(chunk.text + ' ' + sent);
                    if (candidateTokens > targetMax && chunk.text) {
                        chunks.push(chunk);
                        // Overlap: keep last ~overlapTokens chars from previous chunk
                        const overlapChars = this.overlapTokens * 4;
                        const overlap = chunk.text.slice(-overlapChars);
                        chunk = { label: block.label, text: overlap + ' ' + sent };
                    } else {
                        chunk.text = chunk.text ? chunk.text + ' ' + sent : sent;
                    }
                }
                if (chunk.text) chunks.push(chunk);
            } else if (countTokens(mergeBuffer.text + ' ' + block.text) < targetMin) {
                // Merge small blocks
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

        // Step 4: Add overlap between consecutive chunks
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
    // Retrieval
    // =========================================================================

    /**
     * Retrieve top-K chunks for a given query.
     * Always includes chunk[0] (document intro) as context anchor if not already in results.
     * Returns [] if all scores below threshold.
     *
     * @param {string} query - Question text + vendor answer
     * @param {number} [k] - Override topK
     * @returns {{ text: string, sectionLabel: string, score: number }[]}
     */
    retrieveTopK(query, k = null) {
        if (!this._tfidf || this._chunks.length === 0) return [];

        const topK = k || this.topK;
        const scores = [];

        this._tfidf.tfidfs(query, (i, measure) => {
            scores.push({ index: i, score: measure });
        });

        // Sort descending by score
        scores.sort((a, b) => b.score - a.score);

        // Filter by minimum score
        const aboveThreshold = scores.filter(s => s.score >= this.minScore);
        if (aboveThreshold.length === 0) return [];

        // Take top-K
        const topResults = aboveThreshold.slice(0, topK);

        // Ensure chunk[0] is included as context anchor
        const resultIndices = new Set(topResults.map(r => r.index));
        if (!resultIndices.has(0) && this._chunks.length > 0) {
            topResults.push({ index: 0, score: scores.find(s => s.index === 0)?.score || 0 });
        }

        // Deduplicate and map to output
        const seen = new Set();
        return topResults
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
