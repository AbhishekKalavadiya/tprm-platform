/**
 * Approximate token counter for pre-call budget estimation.
 * Uses the ~4 chars per token heuristic. Actual token usage comes
 * from the Gemini response metadata after each call.
 */

function countTokens(text) {
    if (!text) return 0;
    return Math.ceil(text.length / 4);
}

module.exports = { countTokens };
