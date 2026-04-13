/**
 * =============================================================================
 * LLM Provider Factory (LLM Validation Module)
 * =============================================================================
 *
 * Env-driven provider selection. Default: z.ai.
 * Gemini kept as fallback option.
 */

const ZaiProvider = require('./providers/zai.provider');
const GeminiProvider = require('./providers/gemini.provider');

function getLLMProvider(options = {}) {
    const providerName = options.provider || process.env.LLM_VALIDATION_PROVIDER || 'zai';

    switch (providerName) {
        case 'zai':
            return new ZaiProvider(options);
        case 'gemini':
            return new GeminiProvider(options);
        default:
            throw new Error(`Unsupported LLM provider: ${providerName}. Supported: zai, gemini`);
    }
}

module.exports = { getLLMProvider };
