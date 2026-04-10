/**
 * Token → USD cost calculator.
 * Provider pricing is { inputPerM, outputPerM } in dollars per 1M tokens.
 */

function estimateCost({ inputTokens, outputTokens, pricing }) {
    const inputCost = (inputTokens * pricing.inputPerM) / 1_000_000;
    const outputCost = (outputTokens * pricing.outputPerM) / 1_000_000;
    return inputCost + outputCost;
}

/**
 * Project the cost of a single call before making it.
 */
function projectCallCost({ estimatedInputTokens, estimatedOutputTokens, pricing }) {
    return estimateCost({
        inputTokens: estimatedInputTokens,
        outputTokens: estimatedOutputTokens,
        pricing
    });
}

module.exports = { estimateCost, projectCallCost };
