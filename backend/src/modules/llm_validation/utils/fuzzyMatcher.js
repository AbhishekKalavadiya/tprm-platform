/**
 * =============================================================================
 * Fuzzy Matcher Utility (LLM Validation Module)
 * =============================================================================
 *
 * Detects near-miss OCR artifacts of deny-list terms using Levenshtein distance.
 * Examples: "0racle" (zero for O), "Orac1e" (one for l), "Micros0ft".
 *
 * Only flags words that are CLOSE but NOT exact — exact matches are already
 * handled by Pass A (deny-list). The allowed edit distance scales with term
 * length to avoid false positives on short tokens.
 *
 * Uses the `fastest-levenshtein` package for performance.
 */

const { distance } = require('fastest-levenshtein');

// Regex to extract word tokens with their positions from text.
// Captures alphanumeric words with embedded apostrophes/hyphens (length >= 3).
const WORD_RE = /[A-Za-z0-9][A-Za-z0-9'\-]{2,}/g;

/**
 * Extract all word tokens from text, preserving start/end positions.
 *
 * @param {string} text
 * @returns {{ word: string, start: number, end: number }[]}
 */
function extractWords(text) {
    const words = [];
    let m;
    const re = new RegExp(WORD_RE.source, 'g');
    while ((m = re.exec(text)) !== null) {
        words.push({ word: m[0], start: m.index, end: m.index + m[0].length });
    }
    return words;
}

/**
 * Find fuzzy (near-miss) matches for deny-list terms in text.
 *
 * Only returns matches with distance > 0 (distance === 0 means exact match,
 * which is already caught by the deny-list pass).
 *
 * @param {string} text - Block text to scan
 * @param {{ value: string, type: string }[]} terms - Deny-list terms
 * @param {{ maxDistance?: number, minTermLength?: number }} [options]
 * @returns {{ entityType: string, value: string, start: number, end: number, confidence: number, source: string }[]}
 */
function fuzzyMatch(text, terms, options = {}) {
    const maxDistance   = options.maxDistance   !== undefined ? options.maxDistance   : 2;
    const minTermLength = options.minTermLength !== undefined ? options.minTermLength : 4;

    if (!text || !terms || terms.length === 0) return [];

    const detections = [];
    const words = extractWords(text);

    for (const term of terms) {
        if (!term.value) continue;
        const termLen = term.value.length;
        if (termLen < minTermLength) continue;   // Short terms → too many false positives

        const termWords = term.value.split(/\s+/);

        if (termWords.length === 1) {
            // ── Single-word term ──────────────────────────────────────────────
            // Allowed distance scales with term length: floor(termLen / 3), capped at maxDistance
            const allowedDist = Math.min(maxDistance, Math.floor(termLen / 3));
            if (allowedDist === 0) continue;   // Very short terms after scaling

            for (const { word, start, end } of words) {
                // Quick length-difference gate — skip if impossible to be within allowedDist
                if (Math.abs(word.length - termLen) > allowedDist) continue;

                const d = distance(word.toLowerCase(), term.value.toLowerCase());

                // Only near-misses (d > 0 means not exact)
                if (d > 0 && d <= allowedDist) {
                    const confidence = Math.max(0.6, 1 - d / termLen);
                    detections.push({
                        entityType: term.type,
                        value: word,
                        start,
                        end,
                        confidence,
                        source: 'fuzzy_match'
                    });
                }
            }
        } else {
            // ── Multi-word term ───────────────────────────────────────────────
            // Build sliding windows of N consecutive words and compare full phrase
            const n = termWords.length;
            const allowedDist = Math.min(maxDistance, Math.floor(termLen / 3));
            if (allowedDist === 0) continue;

            for (let i = 0; i <= words.length - n; i++) {
                const windowTokens = words.slice(i, i + n);
                // Reconstruct phrase from original text to preserve original spacing
                const windowStart = windowTokens[0].start;
                const windowEnd   = windowTokens[n - 1].end;
                const phrase      = text.substring(windowStart, windowEnd);

                if (Math.abs(phrase.length - termLen) > allowedDist) continue;

                const d = distance(phrase.toLowerCase(), term.value.toLowerCase());

                if (d > 0 && d <= allowedDist) {
                    const confidence = Math.max(0.6, 1 - d / termLen);
                    detections.push({
                        entityType: term.type,
                        value: phrase,
                        start: windowStart,
                        end: windowEnd,
                        confidence,
                        source: 'fuzzy_match'
                    });
                }
            }
        }
    }

    return detections;
}

module.exports = { fuzzyMatch };
