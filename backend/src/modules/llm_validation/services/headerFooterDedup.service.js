/**
 * =============================================================================
 * Header/Footer Dedup Service (LLM Validation Module)
 * =============================================================================
 *
 * Detects repeated header/footer lines common in PDF-extracted SOC reports
 * (company names, page numbers, confidentiality notices that appear on every
 * page), extracts capitalized terms from them for the sanitization deny-list,
 * and repairs two common PDF line-break fragmentation artefacts:
 *
 *   1. Hyphen-fragmented words:  "Ora-\ncle"  →  "Oracle"
 *   2. Soft-wrapped prose lines: lowercase end → lowercase start → rejoined
 *
 * Detection threshold: a line is considered a header/footer if it appears
 * >= max(3, pageCount / 2) times across the document (page numbers are
 * normalised to "N" before counting to collapse per-page variants).
 *
 * Returns { dedupedText, headerFooterTerms } where headerFooterTerms is an
 * array of { value, type: 'REPORT_SUBJECT' } ready for the deny-list.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

class HeaderFooterDedupService {
    // =========================================================================
    // Public API
    // =========================================================================

    /**
     * Process the full document text to detect repeated header/footer lines,
     * extract deny-list terms from them, and rejoin fragmented lines.
     *
     * @param {string} text      - Full cleaned document text
     * @param {number} pageCount - Number of pages in the source PDF (default 1)
     * @returns {{ dedupedText: string, headerFooterTerms: Array<{value: string, type: string}> }}
     */
    process(text, pageCount = 1) {
        if (!text || text.length === 0) {
            return { dedupedText: text, headerFooterTerms: [] };
        }

        // Step 1 — rejoin hyphen-fragmented words ("Ora-\ncle" → "Oracle")
        let working = this._rejoinHyphenFragments(text);

        // Step 2 — rejoin soft-wrapped prose lines (lowercase…\nlowercase)
        working = this._rejoinSoftWrappedLines(working);

        // Step 3 — detect repeated lines and extract terms from them
        const { dedupedText, headerFooterTerms } = this._detectAndExtractRepeatedLines(working, pageCount);

        return { dedupedText, headerFooterTerms };
    }

    // =========================================================================
    // Step 1 — Hyphen fragment rejoining
    // =========================================================================

    /**
     * Rejoin words broken with a hyphen across a line boundary.
     * Example: "Ora-\ncle Infrastructure" → "Oracle Infrastructure"
     *
     * @param {string} text
     * @returns {string}
     */
    _rejoinHyphenFragments(text) {
        // Match: word-chars, a hyphen at end-of-line, optional spaces, newline, optional spaces, word-chars
        return text.replace(/(\w+)-\s*\n\s*(\w)/g, '$1$2');
    }

    // =========================================================================
    // Step 2 — Soft-wrapped line rejoining
    // =========================================================================

    /**
     * Rejoin adjacent lines that are continuation prose (not intentional paragraph
     * breaks). A line is considered a continuation when it ends with a lowercase
     * letter/digit and the next line starts with a lowercase letter.
     *
     * We deliberately do NOT merge lines that start with a capital letter, a
     * bullet, a digit followed by '.', or are blank — those are structural breaks.
     *
     * @param {string} text
     * @returns {string}
     */
    _rejoinSoftWrappedLines(text) {
        // Replace single newlines (not double) between continuation lines with a space.
        // Condition: previous line ends with [a-z0-9,;] and next line starts with [a-z]
        return text.replace(/([a-z0-9,;])\n([a-z])/g, '$1 $2');
    }

    // =========================================================================
    // Step 3 — Repeated-line detection and term extraction
    // =========================================================================

    /**
     * Count line frequencies (after normalising page numbers to "N"), identify
     * lines that appear >= threshold times, extract capitalized terms from them,
     * and return a version of the text with those repeated lines collapsed to a
     * single occurrence (to reduce noise in downstream NER/segmentation).
     *
     * @param {string} text
     * @param {number} pageCount
     * @returns {{ dedupedText: string, headerFooterTerms: Array<{value: string, type: string}> }}
     */
    _detectAndExtractRepeatedLines(text, pageCount) {
        const threshold = Math.max(3, Math.floor(pageCount / 2));

        const lines = text.split('\n');

        // Count normalised-line occurrences
        /** @type {Map<string, number>} */
        const lineCount = new Map();
        /** @type {Map<string, string>} canonical (first seen) form per normalised key */
        const lineCanonical = new Map();

        for (const line of lines) {
            const normalised = this._normaliseLine(line);
            if (normalised.length === 0) continue;
            const prev = lineCount.get(normalised) || 0;
            lineCount.set(normalised, prev + 1);
            if (prev === 0) {
                lineCanonical.set(normalised, line.trim());
            }
        }

        // Identify repeated lines
        /** @type {Set<string>} normalised keys of header/footer lines */
        const repeatedKeys = new Set();
        for (const [key, count] of lineCount.entries()) {
            if (count >= threshold) {
                repeatedKeys.add(key);
            }
        }

        // Extract terms from repeated lines
        const headerFooterTerms = this._extractTermsFromRepeatedLines(repeatedKeys, lineCanonical);

        // Build deduped text: keep first occurrence of a repeated line, remove the rest
        /** @type {Set<string>} keys we have already emitted once */
        const emittedKeys = new Set();
        const dedupedLines = [];

        for (const line of lines) {
            const normalised = this._normaliseLine(line);
            if (normalised.length === 0) {
                // Keep blank lines as structural separators
                dedupedLines.push(line);
                continue;
            }
            if (repeatedKeys.has(normalised)) {
                if (!emittedKeys.has(normalised)) {
                    // First occurrence — keep it (so context is preserved) but mark emitted
                    dedupedLines.push(line);
                    emittedKeys.add(normalised);
                }
                // Subsequent occurrences — drop (they are page headers/footers)
            } else {
                dedupedLines.push(line);
            }
        }

        const dedupedText = dedupedLines.join('\n');
        return { dedupedText, headerFooterTerms };
    }

    /**
     * Normalise a line for frequency counting:
     *   - Trim whitespace
     *   - Collapse internal whitespace to a single space
     *   - Replace standalone page numbers (one or more digits, optionally
     *     preceded by "Page " or "- ") with the token "N"
     *
     * @param {string} line
     * @returns {string}
     */
    _normaliseLine(line) {
        let s = line.trim();
        if (s.length === 0) return '';

        // Collapse whitespace
        s = s.replace(/\s+/g, ' ');

        // Normalise: "Page 12" → "Page N", "- 12 -" → "- N -", bare "12" → "N"
        s = s.replace(/\bPage\s+\d+\b/gi, 'Page N');
        s = s.replace(/[-–]\s*\d+\s*[-–]/g, '- N -');
        s = s.replace(/^\d+$/, 'N');

        return s;
    }

    /**
     * Extract capitalized words and short multi-word phrases from a set of
     * repeated lines to use as deny-list terms.
     *
     * Rules:
     *   - Single words: must start with a capital letter and be >= 3 chars,
     *     excluding common stop words and the page-number token "N".
     *   - Consecutive-capitalized-word sequences of 2–6 words are also added
     *     as a phrase term.
     *
     * @param {Set<string>} repeatedKeys    - Normalised line keys
     * @param {Map<string, string>} canonical - Map of normalised key → first-seen raw form
     * @returns {Array<{value: string, type: 'REPORT_SUBJECT'}>}
     */
    _extractTermsFromRepeatedLines(repeatedKeys, canonical) {
        /** @type {Set<string>} deduplicate across lines */
        const seen = new Set();
        const terms = [];

        // Generic/structural words that should not be added to the deny-list
        const STOP_WORDS = new Set([
            'page', 'the', 'and', 'for', 'of', 'in', 'on', 'at', 'to', 'a',
            'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
            'confidential', 'proprietary', 'restricted', 'internal',
            'report', 'section', 'type', 'prepared', 'by', 'date', 'draft',
            'final', 'version', 'rev', 'copyright', 'all', 'rights', 'reserved',
            'n' // page-number placeholder
        ]);

        for (const key of repeatedKeys) {
            const rawLine = canonical.get(key) || key;

            // Extract sequences of capitalized words
            const capSequences = this._extractCapitalizedSequences(rawLine, STOP_WORDS);

            for (const phrase of capSequences) {
                if (!seen.has(phrase.toLowerCase())) {
                    seen.add(phrase.toLowerCase());
                    terms.push({ value: phrase, type: 'REPORT_SUBJECT' });
                }
            }
        }

        return terms;
    }

    /**
     * Extract capitalized word sequences from a line.
     * Returns individual capitalized words (>= 3 chars, not stop words) AND
     * multi-word phrases of 2–6 consecutive capitalized words.
     *
     * @param {string} line
     * @param {Set<string>} stopWords
     * @returns {string[]}
     */
    _extractCapitalizedSequences(line, stopWords) {
        // Split on non-word characters (spaces, punctuation) — keep tokens
        const tokens = line.split(/[\s,|•\-–—\/\\()\[\]{}:;"']+/).filter(Boolean);

        const results = [];
        let runStart = -1;
        const capRun = []; // accumulates consecutive capitalized tokens

        const flushRun = () => {
            if (capRun.length >= 2) {
                // Add the full phrase
                const phrase = capRun.join(' ');
                if (phrase.length >= 3 && phrase.length <= 80) {
                    results.push(phrase);
                }
                // Also add sub-phrases of length 2 up to capRun.length-1
                for (let len = 2; len < capRun.length; len++) {
                    for (let start = 0; start <= capRun.length - len; start++) {
                        const sub = capRun.slice(start, start + len).join(' ');
                        if (sub.length >= 3) results.push(sub);
                    }
                }
            }
            capRun.length = 0;
        };

        for (const token of tokens) {
            // A "capitalized" token starts with an uppercase letter
            if (/^[A-Z]/.test(token) && !stopWords.has(token.toLowerCase())) {
                if (token.length >= 3) {
                    // Add individual word
                    results.push(token);
                }
                capRun.push(token);
            } else {
                flushRun();
            }
        }
        flushRun();

        // Deduplicate within this line's results
        return [...new Set(results)];
    }
}

module.exports = HeaderFooterDedupService;
