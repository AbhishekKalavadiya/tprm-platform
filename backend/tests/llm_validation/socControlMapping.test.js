const {
    CATEGORY_TO_CONTROLS,
    CONTROL_TO_KEYWORDS,
    getControlFamilies,
    inferControlsFromText
} = require('../../src/modules/llm_validation/utils/socControlMapping');

describe('SOC Control Mapping', () => {
    describe('CATEGORY_TO_CONTROLS', () => {
        test('maps Encryption to CC6', () => {
            expect(CATEGORY_TO_CONTROLS['Encryption']).toContain('CC6');
        });

        test('maps Incident Response to CC7', () => {
            expect(CATEGORY_TO_CONTROLS['Incident Response']).toContain('CC7');
        });

        test('maps Availability to A1', () => {
            expect(CATEGORY_TO_CONTROLS['Availability']).toContain('A1');
        });

        test('General category has empty array', () => {
            expect(CATEGORY_TO_CONTROLS['General']).toEqual([]);
        });
    });

    describe('getControlFamilies', () => {
        test('returns control families for known category', () => {
            const controls = getControlFamilies('Encryption');
            expect(controls).toContain('CC6');
        });

        test('returns empty array for unknown category', () => {
            const controls = getControlFamilies('Nonexistent Category');
            expect(controls).toEqual([]);
        });

        test('returns empty array for null/undefined', () => {
            expect(getControlFamilies(null)).toEqual([]);
            expect(getControlFamilies(undefined)).toEqual([]);
        });

        test('is case-insensitive', () => {
            expect(getControlFamilies('encryption')).toContain('CC6');
            expect(getControlFamilies('ENCRYPTION')).toContain('CC6');
        });
    });

    describe('inferControlsFromText', () => {
        test('infers CC6 from text about encryption', () => {
            const controls = inferControlsFromText('Does the vendor encrypt data at rest?');
            expect(controls).toContain('CC6');
        });

        test('infers CC7 from text about monitoring', () => {
            const controls = inferControlsFromText('How does the vendor monitor for security incidents?');
            expect(controls).toContain('CC7');
        });

        test('infers A1 from text about disaster recovery', () => {
            const controls = inferControlsFromText('What is the disaster recovery plan and RTO?');
            expect(controls).toContain('A1');
        });

        test('returns empty array for text with no domain keywords', () => {
            const controls = inferControlsFromText('What is the company name?');
            expect(controls).toEqual([]);
        });

        test('returns multiple controls when text matches multiple domains', () => {
            const controls = inferControlsFromText('encryption and incident detection monitoring');
            expect(controls).toContain('CC6');
            expect(controls).toContain('CC7');
        });
    });
});
