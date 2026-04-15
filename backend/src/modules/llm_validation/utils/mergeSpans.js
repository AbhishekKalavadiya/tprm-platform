/**
 * =============================================================================
 * Span Merging Utility (LLM Validation Module)
 * =============================================================================
 *
 * When multiple detectors (deny-list, regex, dictionary, NER) find overlapping
 * text spans, this utility resolves conflicts.
 *
 * Priority order (highest -> lowest):
 *   1. deny_list         (known vendor info — always correct)
 *   2. regex              (deterministic PII patterns — high precision)
 *   3. dictionary         (curated SOC dictionaries — high precision)
 *   4. compromise_ner     (ML-based NER — lower precision)
 *   5. fuzzy_match        (Levenshtein near-miss for OCR artifacts)
 *   6. verification_sweep (catch-all re-check)
 *
 * For overlapping spans of equal priority, the longer span wins.
 */

const SOURCE_PRIORITY = {
    'deny_list': 1,
    'regex': 2,
    'dictionary': 3,
    'compromise_ner': 4,
    'fuzzy_match': 5,
    'verification_sweep': 6
};

/**
 * Merge overlapping detections, keeping the higher-priority or longer one.
 *
 * @param {Detection[]} detections - Array of { entityType, value, start, end, confidence, source }
 * @returns {Detection[]} - De-duplicated, non-overlapping detections sorted by start offset
 */
function mergeSpans(detections) {
    if (!detections || detections.length === 0) return [];

    // Sort by start offset, then by priority (lower number = higher priority)
    const sorted = [...detections].sort((a, b) => {
        if (a.start !== b.start) return a.start - b.start;
        const priA = SOURCE_PRIORITY[a.source] || 99;
        const priB = SOURCE_PRIORITY[b.source] || 99;
        if (priA !== priB) return priA - priB;
        // Same priority: longer span wins
        return (b.end - b.start) - (a.end - a.start);
    });

    const merged = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
        const current = sorted[i];
        const last = merged[merged.length - 1];

        // No overlap — keep both
        if (current.start >= last.end) {
            merged.push(current);
            continue;
        }

        // Overlap: compare priority
        const lastPri = SOURCE_PRIORITY[last.source] || 99;
        const currPri = SOURCE_PRIORITY[current.source] || 99;

        if (currPri < lastPri) {
            // Current has higher priority — replace last
            merged[merged.length - 1] = current;
        } else if (currPri === lastPri && (current.end - current.start) > (last.end - last.start)) {
            // Same priority, current is longer — replace last
            merged[merged.length - 1] = current;
        }
        // else: keep last (it has higher or equal priority and is at least as long)
    }

    return merged;
}

module.exports = { mergeSpans, SOURCE_PRIORITY };
