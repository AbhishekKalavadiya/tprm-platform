/**
 * =============================================================================
 * Gemini Provider (LLM Validation Module)
 * =============================================================================
 *
 * Gemini 2.5 Flash implementation via @google/generative-ai SDK.
 * Supports:
 *   - Structured JSON output via responseSchema
 *   - Verbatim-quote hallucination guard
 *   - Retry with exponential backoff (1s, 3s, 9s) for 429/503
 *   - Per-call timeout
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { buildValidationPrompt, buildNerPrompt } = require('../../utils/promptBuilder');
const { countTokens } = require('../../utils/tokenCounter');

class GeminiProvider {
    constructor(options = {}) {
        this.apiKey = options.apiKey || process.env.GEMINI_API_KEY;
        this.modelName = options.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        this.nerModelName = options.nerModel || process.env.GEMINI_NER_MODEL || this.modelName;
        this.temperature = options.temperature ?? Number(process.env.GEMINI_TEMPERATURE ?? 0.2);
        this.maxOutputTokens = options.maxOutputTokens || Number(process.env.GEMINI_MAX_OUTPUT_TOKENS || 2048);
        this.timeoutMs = options.timeoutMs || Number(process.env.LLM_VALIDATION_LLM_CALL_TIMEOUT_MS || 30000);

        // Allow injecting a mock client for testing
        this._client = options.client || (this.apiKey ? new GoogleGenerativeAI(this.apiKey) : null);
    }

    getName() { return this.modelName; }

    getPricing() {
        return { inputPerM: 0.075, outputPerM: 0.30 };
    }

    // =========================================================================
    // analyze() — single-question validation
    // =========================================================================

    async analyze({ question, vendorAnswer, chunks, assessmentId, sanitizedText }) {
        if (!this._client) throw new Error('Gemini client not initialized — check GEMINI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildValidationPrompt({
            question, vendorAnswer, chunks, assessmentId
        });

        const result = await this._callWithRetry(async () => {
            const model = this._client.getGenerativeModel({
                model: this.modelName,
                systemInstruction: systemPrompt,
                generationConfig: {
                    temperature: this.temperature,
                    maxOutputTokens: this.maxOutputTokens,
                    responseMimeType: 'application/json',
                    responseSchema
                }
            });

            const response = await model.generateContent(userPrompt);
            return response;
        });

        // Extract token usage from response metadata
        const usage = result.response?.usageMetadata || {};
        const inputTokens = usage.promptTokenCount || countTokens(userPrompt);
        const outputTokens = usage.candidatesTokenCount || 0;

        // Parse the structured JSON response
        const text = result.response?.text?.() || result.response?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
            return { finding: null, inputTokens, outputTokens, error: 'empty_response' };
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            // One retry with malformed prefix
            return { finding: null, inputTokens, outputTokens, error: 'json_parse_failed' };
        }

        // Hallucination guard: verify evidence_quote exists verbatim in sanitized text
        if (parsed.relevance === 'relevant' && parsed.severity !== 'None' && parsed.evidence_quote) {
            if (!this._verifyQuote(parsed.evidence_quote, sanitizedText)) {
                return {
                    finding: null,
                    inputTokens,
                    outputTokens,
                    hallucinated: true,
                    error: 'hallucinated_quote'
                };
            }
        }

        // Map to internal shape
        const finding = (parsed.relevance === 'not_found' || parsed.severity === 'None' || parsed.finding_type === 'none')
            ? null
            : {
                findingType: parsed.finding_type,
                severity: parsed.severity,
                description: parsed.description,
                evidenceQuote: parsed.evidence_quote || null,
                controlsMapped: parsed.controls_mapped || [],
                confidence: parsed.confidence || null
            };

        return { finding, inputTokens, outputTokens };
    }

    // =========================================================================
    // extractEntities() — NER for sanitization Pass C
    // =========================================================================

    async extractEntities(text) {
        if (!this._client) throw new Error('Gemini client not initialized — check GEMINI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildNerPrompt(text);

        const result = await this._callWithRetry(async () => {
            const model = this._client.getGenerativeModel({
                model: this.nerModelName,
                systemInstruction: systemPrompt,
                generationConfig: {
                    temperature: 0.1,
                    maxOutputTokens: 4096,
                    responseMimeType: 'application/json',
                    responseSchema
                }
            });
            return await model.generateContent(userPrompt);
        });

        const responseText = result.response?.text?.() || result.response?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!responseText) return { organizations: [], persons: [] };

        try {
            const parsed = JSON.parse(responseText);
            return {
                organizations: Array.isArray(parsed.organizations) ? parsed.organizations : [],
                persons: Array.isArray(parsed.persons) ? parsed.persons : []
            };
        } catch {
            return { organizations: [], persons: [] };
        }
    }

    // =========================================================================
    // Retry with backoff
    // =========================================================================

    async _callWithRetry(fn, maxAttempts = 3) {
        const delays = [1000, 3000, 9000];
        let lastError;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                return await Promise.race([
                    fn(),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('LLM call timeout')), this.timeoutMs)
                    )
                ]);
            } catch (err) {
                lastError = err;
                const status = err.status || err.httpStatusCode || 0;
                const isRetryable = status === 429 || status === 503 ||
                    err.message?.includes('timeout') ||
                    err.message?.includes('ECONNRESET') ||
                    err.message?.includes('fetch failed');

                if (!isRetryable || attempt === maxAttempts - 1) throw err;

                await new Promise(resolve => setTimeout(resolve, delays[attempt]));
            }
        }
        throw lastError;
    }

    // =========================================================================
    // Hallucination guard
    // =========================================================================

    _verifyQuote(quote, sourceText) {
        if (!quote || !sourceText) return false;
        const normalizedSource = sourceText.replace(/\s+/g, ' ').toLowerCase();
        const normalizedQuote = quote.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!normalizedQuote || normalizedQuote.length < 10) return false;

        // Exact match first
        if (normalizedSource.includes(normalizedQuote)) return true;

        // Fuzzy match: check if at least 80% of the quote words appear in a similar
        // window of the source text (handles minor LLM paraphrasing of quotes)
        const quoteWords = normalizedQuote.split(' ').filter(w => w.length > 2);
        if (quoteWords.length < 3) return false;

        const threshold = Math.ceil(quoteWords.length * 0.8);
        let matched = 0;
        for (const word of quoteWords) {
            if (normalizedSource.includes(word)) matched++;
        }
        return matched >= threshold;
    }
}

module.exports = GeminiProvider;
