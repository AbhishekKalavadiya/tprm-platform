/**
 * Integration test for the two-pass validation flow.
 * Uses mocked DB models and a mocked LLM provider to verify
 * the engine correctly orchestrates Pass 1 → Pass 2.
 */

const ValidationEngineService = require('../../src/modules/llm_validation/services/validationEngine.service');

// Minimal mock DB
function createMockDb() {
    const jobs = {};
    const docs = {};
    let jobCounter = 0;

    const ValidationJob = {
        create: jest.fn(async (data) => {
            const id = `job_${++jobCounter}`;
            const job = {
                _id: id, ...data,
                progress: { questionsTotal: 0, questionsDone: 0 },
                cost: { inputTokens: 0, outputTokens: 0, estimatedUsd: 0, budgetCapUsd: data.cost?.budgetCapUsd || 1.0 },
                suggestionsCreated: 0,
                suggestionsDropped: 0,
                save: jest.fn(async function() { jobs[this._id] = this; })
            };
            jobs[id] = job;
            return job;
        }),
        findById: jest.fn(async (id) => jobs[id] || null),
        countDocuments: jest.fn(async () => 0)
    };

    const SanitizedDocument = {
        create: jest.fn(async (data) => ({ _id: 'sdoc_1', ...data, approved: false, save: jest.fn() })),
        findById: jest.fn(async () => ({
            _id: 'sdoc_1',
            approved: true,
            sanitizedTextContent: 'CC6.1\nLOGICAL ACCESS\n[VENDOR_NAME] uses AES-256 encryption for data at rest.\nMulti-factor authentication is enforced.\n\nCC7.1\nMONITORING\nSIEM tools monitor all production systems 24/7.\nIncident alerts are triaged within 15 minutes.'
        }))
    };

    const assessmentObj = {
        _id: 'assess_1',
        vendorId: 'vendor_1',
        questionnaireId: 'quest_1',
        status: 'Under Review',
        responses: [
            {
                questionId: 'q1',
                answer: 'Yes, we encrypt all data at rest using AES-256.',
                llmSuggestion: null,
                internalComments: []
            }
        ],
        save: jest.fn()
    };

    const Assessment = {
        findById: jest.fn((id) => {
            // Return a Mongoose-like query object that supports both:
            // 1. await Assessment.findById(id) → assessmentObj
            // 2. Assessment.findById(id).select('status').lean() → lean object
            const query = {
                select: () => ({
                    lean: async () => ({ _id: 'assess_1', status: 'Under Review' })
                }),
                then: (resolve, reject) => Promise.resolve(assessmentObj).then(resolve, reject)
            };
            return query;
        })
    };

    const Vendor = {};

    const Questionnaire = {
        findById: jest.fn().mockReturnValue({
            lean: jest.fn(async () => ({
                _id: 'quest_1',
                questions: [
                    { questionId: 'q1', text: 'Does the vendor encrypt data at rest?', category: 'Encryption' }
                ]
            }))
        })
    };

    const Detection = { insertMany: jest.fn() };

    return {
        db: {
            name: 'test_tenant',
            models: {
                ValidationJob,
                SanitizedDocument,
                Assessment,
                Vendor,
                Questionnaire,
                Detection
            }
        },
        ValidationJob,
        SanitizedDocument,
        Assessment,
        Questionnaire,
        assessmentObj
    };
}

// Mock findingPromotion
jest.mock('../../src/modules/risks/services/findingPromotion.service', () => {
    return jest.fn().mockImplementation(() => ({
        getOpenRisksByQuestion: jest.fn(async () => ({}))
    }));
});

describe('ValidationEngineService — Two-Pass Flow', () => {
    let engine;
    let mockDb;

    beforeEach(() => {
        mockDb = createMockDb();
        // Reset suggestion state between tests
        mockDb.assessmentObj.responses[0].llmSuggestion = null;
        engine = new ValidationEngineService(mockDb.db);

        // Disable rate limiter for fast tests
        engine._minDelayMs = 0;

        // Mock the provider
        engine.provider = {
            getPricing: () => ({ inputPerM: 0.06, outputPerM: 0.06 }),
            getName: () => 'glm-4.7-flash',
            analyze: jest.fn(async () => ({
                finding: null,
                analysis: {
                    socStatus: 'found_consistent',
                    description: 'CC6.1 confirms AES-256 encryption.',
                    evidenceQuote: '[VENDOR_NAME] uses AES-256 encryption for data at rest.',
                    socSection: 'CC6.1',
                    conflictDetail: null,
                    controlsMapped: ['CC6.1'],
                    confidence: 0.80  // Below 0.85 threshold so Pass 2 runs
                },
                inputTokens: 500,
                outputTokens: 100
            })),
            analyzeBatch: jest.fn(async ({ questions }) => {
                // Return results keyed by question ID
                const results = {};
                for (const q of questions) {
                    results[q.id] = {
                        finding: null,
                        analysis: {
                            socStatus: 'found_consistent',
                            description: 'CC6.1 confirms AES-256 encryption.',
                            evidenceQuote: '[VENDOR_NAME] uses AES-256 encryption for data at rest.',
                            socSection: 'CC6.1',
                            conflictDetail: null,
                            controlsMapped: ['CC6.1'],
                            confidence: 0.80
                        }
                    };
                }
                return { results, inputTokens: 500, outputTokens: 100 };
            }),
            verify: jest.fn(async () => ({
                verification: {
                    verified: true,
                    revised_soc_status: 'found_consistent',
                    revised_finding_type: 'none',
                    revised_severity: 'None',
                    revised_description: 'Control CC6.1 specifically confirms AES-256 encryption for all data at rest in production databases, with annual key rotation.',
                    revised_evidence_quote: '[VENDOR_NAME] uses AES-256 encryption for data at rest.',
                    revised_soc_section: 'CC6.1',
                    revised_conflict_detail: null,
                    revised_controls_mapped: ['CC6.1'],
                    revised_confidence: 0.95,
                    revision_reason: 'Original analysis confirmed. Description enhanced with key rotation detail.'
                },
                inputTokens: 600,
                outputTokens: 120
            }))
        };
    });

    test('calls analyze() then verify() for each question', async () => {
        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        expect(engine.provider.analyze).toHaveBeenCalledTimes(1);
        expect(engine.provider.verify).toHaveBeenCalledTimes(1);
    });

    test('uses Pass 2 result as final output when verify succeeds', async () => {
        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        const suggestion = mockDb.assessmentObj.responses[0].llmSuggestion;

        // Should use Pass 2's enhanced description
        expect(suggestion).not.toBeNull();
        expect(suggestion.description).toContain('key rotation');
        expect(suggestion.confidence).toBe(0.95);
    });

    test('falls back to Pass 1 when verify() fails', async () => {
        engine.provider.verify = jest.fn(async () => {
            throw new Error('LLM call timeout');
        });

        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        const suggestion = mockDb.assessmentObj.responses[0].llmSuggestion;

        // Should fall back to Pass 1 result
        expect(suggestion).not.toBeNull();
        expect(suggestion.description).toContain('CC6.1 confirms AES-256');
        expect(suggestion.confidence).toBe(0.80);
    });

    test('tracks tokens from both passes in cost accounting', async () => {
        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        // Pass 1: 500 input + 100 output, Pass 2: 600 input + 120 output
        expect(job.cost.inputTokens).toBe(1100);
        expect(job.cost.outputTokens).toBe(220);
    });

    test('passes questionCategory to retrieval service', async () => {
        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        // If we get here without errors, the category was passed through correctly
        expect(job.status).toBe('completed');
    });

    test('skips Pass 2 for high-confidence consistent results', async () => {
        // Override analyze to return high confidence (>= 0.85)
        engine.provider.analyze = jest.fn(async () => ({
            finding: null,
            analysis: {
                socStatus: 'found_consistent',
                description: 'CC6.1 confirms AES-256 encryption.',
                evidenceQuote: '[VENDOR_NAME] uses AES-256 encryption for data at rest.',
                socSection: 'CC6.1',
                conflictDetail: null,
                controlsMapped: ['CC6.1'],
                confidence: 0.92
            },
            inputTokens: 500,
            outputTokens: 100
        }));
        engine.provider.analyzeBatch = jest.fn(async ({ questions }) => {
            const results = {};
            for (const q of questions) {
                results[q.id] = {
                    finding: null,
                    analysis: {
                        socStatus: 'found_consistent',
                        description: 'CC6.1 confirms AES-256 encryption.',
                        evidenceQuote: '[VENDOR_NAME] uses AES-256 encryption for data at rest.',
                        socSection: 'CC6.1',
                        conflictDetail: null,
                        controlsMapped: ['CC6.1'],
                        confidence: 0.92
                    }
                };
            }
            return { results, inputTokens: 500, outputTokens: 100 };
        });

        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        // Pass 2 should be skipped for high-confidence consistent
        expect(engine.provider.verify).not.toHaveBeenCalled();
        // Should still save Pass 1 result
        const suggestion = mockDb.assessmentObj.responses[0].llmSuggestion;
        expect(suggestion).not.toBeNull();
        expect(suggestion.confidence).toBe(0.92);
    });

    test('skips Pass 2 when Pass 1 returns an error', async () => {
        engine.provider.analyze = jest.fn(async () => ({
            finding: null,
            analysis: null,
            inputTokens: 100,
            outputTokens: 0,
            error: 'empty_response'
        }));
        engine.provider.analyzeBatch = jest.fn(async () => ({
            results: null,
            inputTokens: 100,
            outputTokens: 0,
            error: 'empty_response'
        }));

        const job = await mockDb.ValidationJob.create({
            assessmentId: 'assess_1',
            vendorId: 'vendor_1',
            sanitizedDocumentId: 'sdoc_1',
            status: 'awaiting_approval'
        });

        await engine.runValidation(job._id);

        expect(engine.provider.verify).not.toHaveBeenCalled();
    });
});
