/**
 * =============================================================================
 * LLM Provider Factory (LLM Validation Module)
 * =============================================================================
 *
 * Env-driven provider selection. Default: z.ai.
 */

const ZaiProvider = require('./providers/zai.provider');

function getLLMProvider(options = {}) {
    const providerName = options.provider || process.env.LLM_VALIDATION_PROVIDER || 'zai';

    switch (providerName) {
        case 'zai':
            return new ZaiProvider(options);
        default:
            throw new Error(`Unsupported LLM provider: ${providerName}. Supported: zai`);
    }
}

module.exports = { getLLMProvider };
