const { SOC_SYNONYMS, expandQueryWithSynonyms } = require('../../src/modules/llm_validation/utils/socSynonyms');

describe('SOC Synonyms', () => {
    describe('SOC_SYNONYMS dictionary', () => {
        test('contains encryption synonyms', () => {
            expect(SOC_SYNONYMS['encryption']).toBeDefined();
            expect(SOC_SYNONYMS['encryption']).toContain('AES-256');
            expect(SOC_SYNONYMS['encryption']).toContain('TLS');
            expect(SOC_SYNONYMS['encryption']).toContain('cryptographic');
        });

        test('contains access control synonyms', () => {
            expect(SOC_SYNONYMS['access control']).toBeDefined();
            expect(SOC_SYNONYMS['access control']).toContain('RBAC');
            expect(SOC_SYNONYMS['access control']).toContain('MFA');
            expect(SOC_SYNONYMS['access control']).toContain('IAM');
        });

        test('contains incident response synonyms', () => {
            expect(SOC_SYNONYMS['incident response']).toBeDefined();
            expect(SOC_SYNONYMS['incident response']).toContain('SIEM');
            expect(SOC_SYNONYMS['incident response']).toContain('breach notification');
        });

        test('all entries are arrays of strings', () => {
            for (const [key, synonyms] of Object.entries(SOC_SYNONYMS)) {
                expect(Array.isArray(synonyms)).toBe(true);
                for (const s of synonyms) {
                    expect(typeof s).toBe('string');
                }
            }
        });
    });

    describe('expandQueryWithSynonyms', () => {
        test('expands a query containing "encryption"', () => {
            const expanded = expandQueryWithSynonyms('Does the vendor use encryption at rest?');
            expect(expanded).toContain('encryption');
            expect(expanded).toContain('AES-256');
            expect(expanded).toContain('cryptographic');
            expect(expanded).toContain('data-at-rest');
        });

        test('expands a query containing "access control"', () => {
            const expanded = expandQueryWithSynonyms('What access control mechanisms are in place?');
            expect(expanded).toContain('access control');
            expect(expanded).toContain('RBAC');
            expect(expanded).toContain('authentication');
        });

        test('returns original query when no synonyms match', () => {
            const query = 'What is the company address?';
            const expanded = expandQueryWithSynonyms(query);
            expect(expanded).toBe(query);
        });

        test('handles multiple matching terms in one query', () => {
            const expanded = expandQueryWithSynonyms('encryption and monitoring controls');
            expect(expanded).toContain('AES-256');
            expect(expanded).toContain('SIEM');
        });

        test('does not duplicate terms already in the query', () => {
            const expanded = expandQueryWithSynonyms('Does the vendor use AES-256 encryption?');
            const aesCount = (expanded.match(/AES-256/g) || []).length;
            expect(aesCount).toBe(1);
        });

        test('returns original query when expansion is disabled', () => {
            const query = 'encryption test';
            const expanded = expandQueryWithSynonyms(query, { enabled: false });
            expect(expanded).toBe(query);
        });
    });
});
