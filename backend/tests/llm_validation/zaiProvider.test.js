const ZaiProvider = require('../../src/modules/llm_validation/services/providers/zai.provider');

// Mock OpenAI client
function createMockClient(responseContent) {
    return {
        chat: {
            completions: {
                create: jest.fn().mockResolvedValue({
                    choices: [{ message: { content: JSON.stringify(responseContent) } }],
                    usage: { prompt_tokens: 100, completion_tokens: 50 }
                })
            }
        }
    };
}

describe('ZaiProvider', () => {
    describe('verify()', () => {
        test('calls LLM with verification prompt and returns parsed result', async () => {
            const verificationResponse = {
                verified: true,
                revised_soc_status: 'found_consistent',
                revised_severity: 'None',
                revised_description: 'CC6.1 confirms AES-256 encryption for data at rest.',
                revised_evidence_quote: 'AES-256 encryption is used for all data at rest.',
                revised_soc_section: 'CC6.1',
                revision_reason: 'Original analysis confirmed.'
            };

            const mockClient = createMockClient(verificationResponse);
            const provider = new ZaiProvider({ client: mockClient, apiKey: 'test' });

            const result = await provider.verify({
                question: 'Does the vendor encrypt data?',
                vendorAnswer: 'Yes, AES-256.',
                chunks: [{ text: 'AES-256 encryption is used for all data at rest.', sectionLabel: 'CC6.1' }],
                pass1Result: {
                    soc_status: 'found_consistent',
                    severity: 'None',
                    description: 'Encryption confirmed.',
                    evidence_quote: 'AES-256 encryption is used for all data at rest.'
                },
                sanitizedText: 'AES-256 encryption is used for all data at rest.'
            });

            expect(result.verification).toBeDefined();
            expect(result.verification.verified).toBe(true);
            expect(result.verification.revised_soc_status).toBe('found_consistent');
            expect(result.inputTokens).toBe(100);
            expect(result.outputTokens).toBe(50);
        });

        test('returns hallucinated flag when revised quote not in source', async () => {
            const verificationResponse = {
                verified: false,
                revised_soc_status: 'found_consistent',
                revised_severity: 'None',
                revised_description: 'Something specific.',
                revised_evidence_quote: 'This quote does not exist in the document at all and is completely fabricated.',
                revision_reason: 'Changed quote.'
            };

            const mockClient = createMockClient(verificationResponse);
            const provider = new ZaiProvider({ client: mockClient, apiKey: 'test' });

            const result = await provider.verify({
                question: 'Test question',
                vendorAnswer: 'Test answer',
                chunks: [{ text: 'Actual document content here.', sectionLabel: 'CC6.1' }],
                pass1Result: { soc_status: 'found_consistent' },
                sanitizedText: 'Actual document content here about encryption and security.'
            });

            expect(result.hallucinated).toBe(true);
        });

        test('handles empty LLM response gracefully', async () => {
            const mockClient = {
                chat: {
                    completions: {
                        create: jest.fn().mockResolvedValue({
                            choices: [{ message: { content: '' } }],
                            usage: { prompt_tokens: 100, completion_tokens: 0 }
                        })
                    }
                }
            };

            const provider = new ZaiProvider({ client: mockClient, apiKey: 'test' });

            const result = await provider.verify({
                question: 'Test',
                vendorAnswer: 'Test',
                chunks: [],
                pass1Result: {},
                sanitizedText: ''
            });

            expect(result.error).toBe('empty_response');
            expect(result.verification).toBeNull();
        });

        test('handles JSON parse failure gracefully', async () => {
            const mockClient = {
                chat: {
                    completions: {
                        create: jest.fn().mockResolvedValue({
                            choices: [{ message: { content: 'not valid json' } }],
                            usage: { prompt_tokens: 100, completion_tokens: 10 }
                        })
                    }
                }
            };

            const provider = new ZaiProvider({ client: mockClient, apiKey: 'test' });

            const result = await provider.verify({
                question: 'Test',
                vendorAnswer: 'Test',
                chunks: [],
                pass1Result: {},
                sanitizedText: ''
            });

            expect(result.error).toBe('json_parse_failed');
            expect(result.verification).toBeNull();
        });
    });

    describe('analyze() still works', () => {
        test('returns analysis from LLM response', async () => {
            const analysisResponse = {
                soc_status: 'found_consistent',
                finding_type: 'none',
                severity: 'None',
                description: 'CC6.1 confirms encryption.',
                evidence_quote: 'AES-256 encryption is implemented.',
                soc_section: 'CC6.1',
                controls_mapped: ['CC6.1'],
                confidence: 0.9
            };

            const mockClient = createMockClient(analysisResponse);
            const provider = new ZaiProvider({ client: mockClient, apiKey: 'test' });

            const result = await provider.analyze({
                question: 'Encryption?',
                vendorAnswer: 'Yes',
                chunks: [{ text: 'AES-256 encryption is implemented.', sectionLabel: 'CC6.1' }],
                assessmentId: 'test-123',
                sanitizedText: 'AES-256 encryption is implemented.'
            });

            expect(result.analysis.socStatus).toBe('found_consistent');
            expect(result.finding).toBeNull();
        });
    });
});
