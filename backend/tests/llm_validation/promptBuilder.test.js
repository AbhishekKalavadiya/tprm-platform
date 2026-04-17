const {
    SYSTEM_PROMPT,
    RESPONSE_SCHEMA,
    VERIFICATION_SYSTEM_PROMPT,
    VERIFICATION_SCHEMA,
    buildValidationPrompt,
    buildVerificationPrompt,
    buildNerPrompt
} = require('../../src/modules/llm_validation/utils/promptBuilder');

describe('Prompt Builder', () => {
    describe('SYSTEM_PROMPT (Pass 1)', () => {
        test('contains chain-of-thought reasoning instructions', () => {
            expect(SYSTEM_PROMPT).toContain('REASONING PROCESS');
            expect(SYSTEM_PROMPT).toContain('identify which SOC report excerpts');
        });

        test('contains banned phrases list', () => {
            expect(SYSTEM_PROMPT).toContain('BANNED PHRASES');
            expect(SYSTEM_PROMPT).toContain('is consistent with the SOC report');
        });

        test('contains specificity rules', () => {
            expect(SYSTEM_PROMPT).toContain('SPECIFICITY RULES');
            expect(SYSTEM_PROMPT).toContain('specific control ID');
        });

        test('contains good example with specific control reference', () => {
            expect(SYSTEM_PROMPT).toContain('EXAMPLE OF GOOD ANALYSIS');
            expect(SYSTEM_PROMPT).toContain('CC6.1');
        });

        test('contains bad example to avoid', () => {
            expect(SYSTEM_PROMPT).toContain('EXAMPLE OF BAD ANALYSIS');
        });

        test('preserves masking instruction', () => {
            expect(SYSTEM_PROMPT).toContain('[VENDOR_NAME]');
            expect(SYSTEM_PROMPT).toContain('opaque tokens');
        });

        test('preserves security instruction against prompt injection', () => {
            expect(SYSTEM_PROMPT).toContain('untrusted data');
        });
    });

    describe('VERIFICATION_SYSTEM_PROMPT (Pass 2)', () => {
        test('exists and is a string', () => {
            expect(typeof VERIFICATION_SYSTEM_PROMPT).toBe('string');
            expect(VERIFICATION_SYSTEM_PROMPT.length).toBeGreaterThan(100);
        });

        test('contains verification checklist', () => {
            expect(VERIFICATION_SYSTEM_PROMPT).toContain('QUOTE CHECK');
            expect(VERIFICATION_SYSTEM_PROMPT).toContain('RELEVANCE CHECK');
            expect(VERIFICATION_SYSTEM_PROMPT).toContain('SPECIFICITY CHECK');
            expect(VERIFICATION_SYSTEM_PROMPT).toContain('STATUS CHECK');
            expect(VERIFICATION_SYSTEM_PROMPT).toContain('SEVERITY CHECK');
        });
    });

    describe('VERIFICATION_SCHEMA', () => {
        test('requires verified, revised_soc_status, revised_severity, revised_description', () => {
            expect(VERIFICATION_SCHEMA.required).toContain('verified');
            expect(VERIFICATION_SCHEMA.required).toContain('revised_soc_status');
            expect(VERIFICATION_SCHEMA.required).toContain('revised_severity');
            expect(VERIFICATION_SCHEMA.required).toContain('revised_description');
        });

        test('has revision_reason property', () => {
            expect(VERIFICATION_SCHEMA.properties.revision_reason).toBeDefined();
        });
    });

    describe('buildValidationPrompt', () => {
        test('builds prompt with question, answer, and excerpts', () => {
            const result = buildValidationPrompt({
                question: 'Does the vendor encrypt data?',
                vendorAnswer: 'Yes, we use AES-256.',
                chunks: [{ text: 'Data is encrypted with AES-256.', sectionLabel: 'CC6.1' }],
                assessmentId: 'test-123'
            });
            expect(result.systemPrompt).toBe(SYSTEM_PROMPT);
            expect(result.userPrompt).toContain('Does the vendor encrypt data?');
            expect(result.userPrompt).toContain('Yes, we use AES-256.');
            expect(result.userPrompt).toContain('Data is encrypted with AES-256.');
            expect(result.userPrompt).toContain('CC6.1');
            expect(result.responseSchema).toBe(RESPONSE_SCHEMA);
        });
    });

    describe('buildVerificationPrompt', () => {
        test('builds prompt with pass1 result included', () => {
            const pass1Result = {
                soc_status: 'found_consistent',
                severity: 'None',
                description: 'Encryption is confirmed.',
                evidence_quote: 'AES-256 is used.',
                soc_section: 'CC6.1'
            };
            const result = buildVerificationPrompt({
                question: 'Does the vendor encrypt data?',
                vendorAnswer: 'Yes, we use AES-256.',
                chunks: [{ text: 'Data is encrypted with AES-256.', sectionLabel: 'CC6.1' }],
                pass1Result
            });
            expect(result.systemPrompt).toBe(VERIFICATION_SYSTEM_PROMPT);
            expect(result.userPrompt).toContain('PRIOR ANALYSIS');
            expect(result.userPrompt).toContain('found_consistent');
            expect(result.userPrompt).toContain('AES-256 is used.');
            expect(result.responseSchema).toBe(VERIFICATION_SCHEMA);
        });
    });

    describe('buildNerPrompt (unchanged)', () => {
        test('still works for NER extraction', () => {
            const result = buildNerPrompt('Some text with names.');
            expect(result.systemPrompt).toBeDefined();
            expect(result.userPrompt).toContain('Some text with names.');
        });
    });
});
