/**
 * =============================================================================
 * z.ai Provider (LLM Validation Module)
 * =============================================================================
 *
 * z.ai (Zhipu AI / GLM models) implementation via OpenAI-compatible SDK.
 * Used ONLY for validation (analyze). NER is handled locally — no text
 * is sent to z.ai during sanitization.
 *
 * Supports:
 *   - Structured JSON output via response_format
 *   - Verbatim-quote hallucination guard with fuzzy matching
 *   - Retry with exponential backoff for 429/503
 *   - Per-call timeout
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { OpenAI } = require('openai');
const { buildValidationPrompt, buildBatchValidationPrompt, buildVerificationPrompt } = require('../../utils/promptBuilder');
const { countTokens } = require('../../utils/tokenCounter');

class ZaiProvider {
    constructor(options = {}) {
        this.apiKey = options.apiKey || process.env.ZAI_API_KEY;
        this.modelName = options.model || process.env.ZAI_MODEL || 'glm-4.7-flash';
        this.temperature = options.temperature ?? Number(process.env.ZAI_TEMPERATURE ?? 0.1);
        this.maxOutputTokens = options.maxOutputTokens || Number(process.env.ZAI_MAX_OUTPUT_TOKENS || 8192);
        this.timeoutMs = options.timeoutMs || Number(process.env.LLM_VALIDATION_LLM_CALL_TIMEOUT_MS || 60000);
        // glm-4.7-flash is a reasoning model — reasoning_content consumes tokens from max_tokens
        // budget. We need high max_tokens so reasoning doesn't exhaust the budget before content.

        this._client = options.client || (this.apiKey
            ? new OpenAI({
                apiKey: this.apiKey,
                baseURL: 'https://api.z.ai/api/paas/v4/'
            })
            : null);
    }

    getName() { return this.modelName; }

    getPricing() {
        // GLM model pricing (USD per 1M tokens)
        const pricingMap = {
            'glm-4.5': { inputPerM: 0.10, outputPerM: 0.10 },
            'glm-4.5-air': { inputPerM: 0.06, outputPerM: 0.06 },
            'glm-4.6': { inputPerM: 0.20, outputPerM: 0.20 },
            'glm-4.7': { inputPerM: 0.60, outputPerM: 0.60 },
            'glm-4.7-flash': { inputPerM: 0.06, outputPerM: 0.06 },
            'glm-5': { inputPerM: 1.00, outputPerM: 1.00 },
            'glm-5-turbo': { inputPerM: 0.50, outputPerM: 0.50 },
            'glm-5.1': { inputPerM: 1.00, outputPerM: 1.00 }
        };
        return pricingMap[this.modelName] || { inputPerM: 0.10, outputPerM: 0.10 };
    }

    // =========================================================================
    // analyze() — single-question validation
    // =========================================================================

    async analyze({ question, vendorAnswer, chunks, assessmentId, sanitizedText }) {
        if (!this._client) throw new Error('z.ai client not initialized — check ZAI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildValidationPrompt({
            question, vendorAnswer, chunks, assessmentId
        });

        const result = await this._callWithRetry(async () => {
            const response = await this._client.chat.completions.create({
                model: this.modelName,
                temperature: this.temperature,
                max_tokens: this.maxOutputTokens,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt + '\n\nRespond with a JSON object matching this schema:\n' + JSON.stringify(responseSchema, null, 2) },
                    { role: 'user', content: userPrompt }
                ]
            });
            return response;
        });

        // Extract token usage
        const usage = result.usage || {};
        const inputTokens = usage.prompt_tokens || countTokens(userPrompt);
        const outputTokens = usage.completion_tokens || 0;

        // Parse the JSON response
        const text = result.choices?.[0]?.message?.content;
        if (!text) {
            return { finding: null, inputTokens, outputTokens, error: 'empty_response' };
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { finding: null, inputTokens, outputTokens, error: 'json_parse_failed' };
        }

        // Sanity check: if LLM says "not_found" but description/evidence clearly shows it found something, fix the status
        parsed = this._fixInconsistentStatus(parsed);

        // Hallucination guard: verify evidence_quote exists in sanitized text
        if (parsed.evidence_quote && parsed.soc_status !== 'not_found') {
            if (!this._verifyQuote(parsed.evidence_quote, sanitizedText)) {
                return {
                    finding: null,
                    analysis: {
                        socStatus: 'not_found',
                        description: 'AI analysis could not be verified — evidence quote not found in document.',
                        evidenceQuote: null,
                        socSection: null,
                        conflictDetail: null
                    },
                    inputTokens,
                    outputTokens,
                    hallucinated: true,
                    error: 'hallucinated_quote'
                };
            }
        }

        // Always build a detailed analysis object for every question
        const analysis = {
            socStatus: parsed.soc_status || 'not_found',
            description: parsed.description || '',
            evidenceQuote: parsed.evidence_quote || null,
            socSection: parsed.soc_section || null,
            conflictDetail: parsed.conflict_detail || null,
            controlsMapped: parsed.controls_mapped || [],
            confidence: parsed.confidence || null
        };

        // Finding is non-null only when there's an actual issue
        const finding = (parsed.soc_status === 'found_conflicting' && parsed.severity !== 'None')
            ? {
                findingType: parsed.finding_type || 'contradiction',
                severity: parsed.severity,
                description: parsed.description,
                evidenceQuote: parsed.evidence_quote || null,
                conflictDetail: parsed.conflict_detail || null,
                controlsMapped: parsed.controls_mapped || [],
                confidence: parsed.confidence || null
            }
            : null;

        return { finding, analysis, inputTokens, outputTokens };
    }

    // =========================================================================
    // analyzeBatch() — multiple questions in one LLM call
    // =========================================================================

    async analyzeBatch({ questions, chunks, assessmentId, sanitizedText }) {
        if (!this._client) throw new Error('z.ai client not initialized — check ZAI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildBatchValidationPrompt({
            questions, chunks, assessmentId
        });

        const result = await this._callWithRetry(async () => {
            const response = await this._client.chat.completions.create({
                model: this.modelName,
                temperature: this.temperature,
                max_tokens: Math.min(this.maxOutputTokens + (1024 * Math.min(questions.length, 4)), 16384),
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt + '\n\nRespond with a JSON object matching this schema:\n' + JSON.stringify(responseSchema, null, 2) },
                    { role: 'user', content: userPrompt }
                ]
            });
            return response;
        });

        const usage = result.usage || {};
        const inputTokens = usage.prompt_tokens || countTokens(userPrompt);
        const outputTokens = usage.completion_tokens || 0;

        const text = result.choices?.[0]?.message?.content;
        if (!text) {
            return { results: null, inputTokens, outputTokens, error: 'empty_response' };
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { results: null, inputTokens, outputTokens, error: 'json_parse_failed' };
        }

        // Normalize: accept both { results: [...] } and bare array
        const rawResults = Array.isArray(parsed) ? parsed : (parsed.results || []);

        // Process each result — apply hallucination guard, build analysis/finding
        const processedResults = {};
        for (const r of rawResults) {
            const qId = r.question_id;
            if (!qId) continue;

            // Sanity check: fix inconsistent status
            this._fixInconsistentStatus(r);

            // Hallucination guard
            if (r.evidence_quote && r.soc_status !== 'not_found') {
                if (!this._verifyQuote(r.evidence_quote, sanitizedText)) {
                    processedResults[qId] = {
                        finding: null,
                        analysis: {
                            socStatus: 'not_found',
                            description: 'AI analysis could not be verified — evidence quote not found in document.',
                            evidenceQuote: null, socSection: null, conflictDetail: null
                        },
                        hallucinated: true,
                        error: 'hallucinated_quote'
                    };
                    continue;
                }
            }

            const analysis = {
                socStatus: r.soc_status || 'not_found',
                description: r.description || '',
                evidenceQuote: r.evidence_quote || null,
                socSection: r.soc_section || null,
                conflictDetail: r.conflict_detail || null,
                controlsMapped: r.controls_mapped || [],
                confidence: r.confidence || null
            };

            const finding = (r.soc_status === 'found_conflicting' && r.severity !== 'None')
                ? {
                    findingType: r.finding_type || 'contradiction',
                    severity: r.severity,
                    description: r.description,
                    evidenceQuote: r.evidence_quote || null,
                    conflictDetail: r.conflict_detail || null,
                    controlsMapped: r.controls_mapped || [],
                    confidence: r.confidence || null
                }
                : null;

            processedResults[qId] = { finding, analysis };
        }

        return { results: processedResults, inputTokens, outputTokens };
    }

    // =========================================================================
    // verify() — Pass 2 verification of a Pass 1 result
    // =========================================================================

    async verify({ question, vendorAnswer, chunks, pass1Result, sanitizedText }) {
        if (!this._client) throw new Error('z.ai client not initialized — check ZAI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildVerificationPrompt({
            question, vendorAnswer, chunks, pass1Result
        });

        const result = await this._callWithRetry(async () => {
            const response = await this._client.chat.completions.create({
                model: this.modelName,
                temperature: this.temperature,
                max_tokens: this.maxOutputTokens,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt + '\n\nRespond with a JSON object matching this schema:\n' + JSON.stringify(responseSchema, null, 2) },
                    { role: 'user', content: userPrompt }
                ]
            });
            return response;
        });

        const usage = result.usage || {};
        const inputTokens = usage.prompt_tokens || countTokens(userPrompt);
        const outputTokens = usage.completion_tokens || 0;

        const text = result.choices?.[0]?.message?.content;
        if (!text) {
            return { verification: null, inputTokens, outputTokens, error: 'empty_response' };
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { verification: null, inputTokens, outputTokens, error: 'json_parse_failed' };
        }

        // Hallucination guard on revised quote
        if (parsed.revised_evidence_quote && parsed.revised_soc_status !== 'not_found') {
            if (!this._verifyQuote(parsed.revised_evidence_quote, sanitizedText)) {
                return {
                    verification: {
                        verified: false,
                        revised_soc_status: 'not_found',
                        revised_severity: 'None',
                        revised_description: 'Verification could not confirm evidence — quote not found in document.',
                        revised_evidence_quote: null,
                        revised_soc_section: null,
                        revised_conflict_detail: null,
                        revision_reason: 'Revised evidence quote failed hallucination check.'
                    },
                    inputTokens,
                    outputTokens,
                    hallucinated: true,
                    error: 'hallucinated_quote'
                };
            }
        }

        return { verification: parsed, inputTokens, outputTokens };
    }

    // =========================================================================
    // Retry with backoff
    // =========================================================================

    async _callWithRetry(fn, maxAttempts = 4) {
        const delays = [5000, 15000, 30000, 60000];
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

                // Use Retry-After header if available
                const retryAfter = err.headers?.['retry-after'];
                const delay = retryAfter
                    ? Math.ceil(parseFloat(retryAfter) * 1000) + 2000
                    : delays[attempt];

                console.warn(`[ZaiProvider] 429/503 retry ${attempt + 1}/${maxAttempts}, waiting ${(delay / 1000).toFixed(0)}s`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw lastError;
    }

    // =========================================================================
    // Status consistency check
    // =========================================================================

    /**
     * glm-4.7-flash (reasoning model) sometimes returns soc_status: "not_found"
     * but writes a description that clearly describes found evidence. This method
     * detects and fixes that inconsistency.
     */
    _fixInconsistentStatus(parsed) {
        if (!parsed || parsed.soc_status !== 'not_found') return parsed;

        const desc = (parsed.description || '').toLowerCase();
        const hasEvidence = parsed.evidence_quote && parsed.evidence_quote.length > 15;
        const hasSection = parsed.soc_section && parsed.soc_section.length > 2;

        // Phrases that indicate the model actually found something
        const foundIndicators = [
            'confirms', 'confirmed', 'explicitly lists', 'explicitly states',
            'describes', 'documents', 'specifies', 'indicates that',
            'demonstrates', 'verifies', 'supports the vendor',
            'the soc report states', 'the report states', 'the report describes',
            'excerpt', 'control cc', 'section cc',
            'this confirms', 'this supports', 'this verifies',
            'evidence shows', 'evidence confirms', 'evidence supports'
        ];

        const descSuggestsFound = foundIndicators.some(phrase => desc.includes(phrase));

        // Conflict indicators
        const conflictIndicators = [
            'contradicts', 'conflicts with', 'does not match',
            'inconsistent with', 'vendor claimed', 'however the soc',
            'discrepancy', 'mismatch'
        ];
        const descSuggestsConflict = conflictIndicators.some(phrase => desc.includes(phrase));

        if (descSuggestsConflict && (hasEvidence || hasSection)) {
            console.log(`[ZaiProvider] Status fix: not_found → found_conflicting (description indicates conflict)`);
            parsed.soc_status = 'found_conflicting';
            if (!parsed.severity || parsed.severity === 'None') parsed.severity = 'Medium';
            if (!parsed.finding_type || parsed.finding_type === 'none') parsed.finding_type = 'contradiction';
        } else if (descSuggestsFound && (hasEvidence || hasSection)) {
            console.log(`[ZaiProvider] Status fix: not_found → found_consistent (description indicates evidence found)`);
            parsed.soc_status = 'found_consistent';
            parsed.severity = 'None';
            parsed.finding_type = 'none';
        }

        return parsed;
    }

    // =========================================================================
    // Hallucination guard (fuzzy matching)
    // =========================================================================

    _verifyQuote(quote, sourceText) {
        if (!quote || !sourceText) return false;
        const normalizedSource = sourceText.replace(/\s+/g, ' ').toLowerCase();
        const normalizedQuote = quote.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!normalizedQuote || normalizedQuote.length < 10) return false;

        // Exact match first
        if (normalizedSource.includes(normalizedQuote)) return true;

        // Fuzzy match: 80% of quote words (length > 2) must appear in source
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

module.exports = ZaiProvider;
