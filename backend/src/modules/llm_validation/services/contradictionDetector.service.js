/**
 * =============================================================================
 * Contradiction Detector Service (Evidence Intelligence)
 * =============================================================================
 *
 * Cross-references extracted document findings against vendor questionnaire
 * answers to detect contradictions, overstatements, and evidence gaps.
 */

const { getLLMProvider } = require('./llmProvider.service');
const { estimateCost } = require('../utils/costCalculator');
const { buildContradictionPrompt } = require('../utils/extractionPromptBuilder');

class ContradictionDetectorService {
    constructor(db) {
        this.db = db;
        this.DocumentIntelligence = db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(db);
        this.Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);

        this.provider = null;
        this._rpmLimit = Number(process.env.LLM_VALIDATION_RPM_LIMIT) || 3;
        this._minDelayMs = Math.ceil(60000 / this._rpmLimit);
        this._lastCallTime = 0;
    }

    _getProvider() {
        if (!this.provider) this.provider = getLLMProvider();
        return this.provider;
    }

    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async _rateLimitedCall(fn, label = '') {
        const now = Date.now();
        const elapsed = now - this._lastCallTime;
        if (elapsed < this._minDelayMs) {
            const waitMs = this._minDelayMs - elapsed;
            console.log(`[ContradictionDetector] Rate limit: waiting ${(waitMs / 1000).toFixed(1)}s${label ? ` (${label})` : ''}`);
            await this._sleep(waitMs);
        }

        const maxRetries = 3;
        let lastErr;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                this._lastCallTime = Date.now();
                return await fn();
            } catch (err) {
                lastErr = err;
                const msg = err.message || '';
                const isRetryable = msg.includes('429') || msg.includes('503');
                if (!isRetryable || attempt === maxRetries) throw err;

                const backoffMs = Math.min(15000 * Math.pow(2, attempt), 120000);
                console.warn(`[ContradictionDetector] Retry ${attempt + 1}/${maxRetries}: ${msg.substring(0, 120)}`);
                await this._sleep(backoffMs);
            }
        }
        throw lastErr;
    }

    /**
     * Detect contradictions between vendor answers and extracted findings.
     * @param {string} intelId - DocumentIntelligence._id
     * @returns {DocumentIntelligence} Updated record with contradictions
     */
    async detect(intelId) {
        const intel = await this.DocumentIntelligence.findById(intelId);
        if (!intel) throw new Error('DocumentIntelligence record not found');
        if (intel.status !== 'extracted') throw new Error(`Cannot detect contradictions: status is "${intel.status}", expected "extracted"`);

        if (!intel.findings || intel.findings.length === 0) {
            intel.status = 'completed';
            intel.contradictions = [];
            intel.completedAt = new Date();
            await intel.save();
            return intel;
        }

        intel.status = 'detecting_contradictions';
        await intel.save();

        const provider = this._getProvider();
        const pricing = provider.getPricing();

        try {
            const assessment = await this.Assessment.findById(intel.assessmentId);
            if (!assessment) throw new Error('Assessment not found');

            const Questionnaire = this.db.models.Questionnaire || require('../../assessments/models/Questionnaire')(this.db);
            const questionnaire = await Questionnaire.findById(assessment.questionnaireId).lean();

            const questionTextMap = {};
            if (questionnaire && Array.isArray(questionnaire.questions)) {
                for (const q of questionnaire.questions) {
                    const key = q.questionId || (q._id && q._id.toString());
                    if (key) questionTextMap[key] = q.text || q.questionText || q.label || 'Question';
                }
            }

            const questionsWithAnswers = assessment.responses
                .filter(r => r.answer && String(r.answer).trim().length > 0)
                .map(r => ({
                    id: r.questionId,
                    text: questionTextMap[r.questionId] || r.questionId,
                    answer: typeof r.answer === 'string' ? r.answer : JSON.stringify(r.answer)
                }));

            if (questionsWithAnswers.length === 0) {
                intel.status = 'completed';
                intel.contradictions = [];
                intel.completedAt = new Date();
                await intel.save();
                return intel;
            }

            // Process in batches of 5 questions
            const BATCH_SIZE = 5;
            const allContradictions = [];

            for (let i = 0; i < questionsWithAnswers.length; i += BATCH_SIZE) {
                const batch = questionsWithAnswers.slice(i, i + BATCH_SIZE);

                const prompt = buildContradictionPrompt({
                    questionsWithAnswers: batch,
                    extractedFindings: intel.findings
                });

                const result = await this._rateLimitedCall(async () => {
                    const response = await provider._client.chat.completions.create({
                        model: provider.modelName,
                        temperature: 0.1,
                        max_tokens: provider.maxOutputTokens,
                        response_format: { type: 'json_object' },
                        messages: [
                            { role: 'system', content: prompt.systemPrompt + '\n\nRespond with JSON:\n' + JSON.stringify(prompt.responseSchema, null, 2) },
                            { role: 'user', content: prompt.userPrompt }
                        ]
                    });
                    return response;
                }, `contradiction-batch-${Math.floor(i / BATCH_SIZE) + 1}`);

                const batchUsage = result.usage || {};
                intel.cost.inputTokens += batchUsage.prompt_tokens || 0;
                intel.cost.outputTokens += batchUsage.completion_tokens || 0;

                try {
                    const parsed = JSON.parse(result.choices[0].message.content);
                    if (Array.isArray(parsed.contradictions)) {
                        allContradictions.push(...parsed.contradictions);
                    }
                } catch (parseErr) {
                    console.warn(`[ContradictionDetector] Batch ${Math.floor(i / BATCH_SIZE) + 1} parse failed: ${parseErr.message}`);
                }
            }

            intel.contradictions = allContradictions.map(c => ({
                questionId: c.question_id,
                questionText: questionTextMap[c.question_id] || c.question_id,
                vendorClaim: c.vendor_claim,
                evidenceReality: c.evidence_reality,
                vendorQuote: c.vendor_quote || null,
                evidenceQuote: c.evidence_quote || null,
                severity: c.severity,
                category: c.category,
                suggestedFollowUp: c.suggested_follow_up || null,
                status: 'open'
            }));

            intel.cost.estimatedUsd = estimateCost({
                inputTokens: intel.cost.inputTokens,
                outputTokens: intel.cost.outputTokens,
                pricing
            });

            intel.status = 'completed';
            intel.completedAt = new Date();
            await intel.save();

            console.log(`[ContradictionDetector] Found ${intel.contradictions.length} contradictions (cost: $${intel.cost.estimatedUsd.toFixed(4)})`);

            return intel;
        } catch (err) {
            intel.status = 'failed';
            intel.error = err.message;
            await intel.save();
            throw err;
        }
    }

    async updateContradictionStatus(intelId, contradictionId, status, userId, note) {
        const intel = await this.DocumentIntelligence.findById(intelId);
        if (!intel) throw new Error('DocumentIntelligence record not found');

        const contradiction = intel.contradictions.id(contradictionId);
        if (!contradiction) throw new Error('Contradiction not found');

        contradiction.status = status;
        if (status === 'resolved' || status === 'dismissed') {
            contradiction.resolvedBy = userId;
            contradiction.resolvedAt = new Date();
            contradiction.resolutionNote = note || null;
        }

        await intel.save();
        return contradiction;
    }
}

module.exports = ContradictionDetectorService;
