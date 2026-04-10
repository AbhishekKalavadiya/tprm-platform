/**
 * =============================================================================
 * LLM Provider Factory (LLM Validation Module)
 * =============================================================================
 *
 * Env-driven provider selection. Phase 1: only Gemini.
 * Future: add 'openai', 'anthropic', 'bedrock' cases.
 */

const GeminiProvider = require('./providers/gemini.provider');

function getLLMProvider(options = {}) {
    const providerName = options.provider || process.env.LLM_VALIDATION_PROVIDER || 'gemini';

    switch (providerName) {
        case 'gemini':
            return new GeminiProvider(options);
        default:
            throw new Error(`Unsupported LLM provider: ${providerName}. Supported: gemini`);
    }
}

module.exports = { getLLMProvider };
