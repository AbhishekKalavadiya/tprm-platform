/**
 * Unit tests for bulk vendor import parsing, normalization, and validation.
 */

const router = require('../src/modules/vendors/routes/vendor.routes');

describe('Bulk Vendor Import Helper Unit Tests', () => {
    describe('normalizeColumnName', () => {
        test('should map exact matches correctly', () => {
            expect(router.normalizeColumnName('name')).toBe('name');
            expect(router.normalizeColumnName('website')).toBe('website');
            expect(router.normalizeColumnName('industry')).toBe('industry');
        });

        test('should map variations case-insensitively and with trimming', () => {
            expect(router.normalizeColumnName('  Vendor Name  ')).toBe('name');
            expect(router.normalizeColumnName('contact_name')).toBe('contactName');
            expect(router.normalizeColumnName('contact-email')).toBe('contactEmail');
            expect(router.normalizeColumnName('POC')).toBe('contactName');
            expect(router.normalizeColumnName('Services Provided')).toBe('servicesProvided');
            expect(router.normalizeColumnName('Data Elements')).toBe('dataElements');
            expect(router.normalizeColumnName('data classification')).toBe('dataElements');
            expect(router.normalizeColumnName('Business Owner Name')).toBe('internalOwnerName');
            expect(router.normalizeColumnName('internal owner email')).toBe('internalOwnerEmail');
            expect(router.normalizeColumnName('assessor name')).toBe('assessorName');
            expect(router.normalizeColumnName('assessor email')).toBe('assessorEmail');
        });

        test('should return null for unknown columns', () => {
            expect(router.normalizeColumnName('random_column')).toBeNull();
        });
    });

    describe('validateRow', () => {
        let existingNames;

        beforeEach(() => {
            existingNames = new Set();
        });

        test('should succeed and return empty errors for valid input', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors).toEqual([]);
        });

        test('should fail when required fields are missing', () => {
            const row = {
                name: '',
                contactName: '  ',
                contactEmail: undefined
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors).toContain('Name is required');
            expect(errors).toContain('Contact name is required');
            expect(errors).toContain('Contact email is required');
        });

        test('should fail on invalid email format', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'invalidemail'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors.some(e => e.includes('Invalid email'))).toBe(true);
        });

        test('should normalize valid industry case-insensitively', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                industry: 'saas'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors).toEqual([]);
            expect(row.industry).toBe('SaaS'); // Normalized to SaaS
        });

        test('should normalize valid risk tier case-insensitively', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                riskTier: 'high'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors).toEqual([]);
            expect(row.riskTier).toBe('High'); // Normalized to High
        });

        test('should fail on invalid industry or risk tier', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                industry: 'Invalid Industry Name',
                riskTier: 'SuperHigh'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors.some(e => e.includes('Invalid industry'))).toBe(true);
            expect(errors.some(e => e.includes('Invalid risk tier'))).toBe(true);
        });

        test('should auto-correct website prefix', () => {
            const row = {
                name: 'Test Vendor',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                website: 'google.com'
            };
            const errors = router.validateRow(row, 0, existingNames);
            expect(errors).toEqual([]);
            expect(row.website).toBe('https://google.com');
        });

        test('should detect duplicates within the file', () => {
            const row1 = {
                name: 'Acme Corp',
                contactName: 'John',
                contactEmail: 'john@acme.com'
            };
            const row2 = {
                name: '  acme corp  ', // case-insensitive + spacing check
                contactName: 'Jane',
                contactEmail: 'jane@acme.com'
            };

            const errors1 = router.validateRow(row1, 0, existingNames);
            expect(errors1).toEqual([]);

            const errors2 = router.validateRow(row2, 1, existingNames);
            expect(errors2.some(e => e.includes('Duplicate vendor name in file'))).toBe(true);
        });

        test('should validate Business Owner and Assessor details correctly', () => {
            // Missing email but has name
            const row1 = {
                name: 'Test Vendor 1',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                internalOwnerName: 'Sarah Owner'
            };
            const errors1 = router.validateRow(row1, 0, existingNames);
            expect(errors1).toContain('Business Owner Email is required when Business Owner Name is provided');

            // Missing name but has email
            const row2 = {
                name: 'Test Vendor 2',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                assessorEmail: 'alex@acme.com'
            };
            const errors2 = router.validateRow(row2, 0, existingNames);
            expect(errors2).toContain('Assessor Name is required when Assessor Email is provided');

            // Invalid email formats
            const row3 = {
                name: 'Test Vendor 3',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                internalOwnerName: 'Sarah Owner',
                internalOwnerEmail: 'invalid-email',
                assessorName: 'Alex Assessor',
                assessorEmail: 'bad-email'
            };
            const errors3 = router.validateRow(row3, 0, existingNames);
            expect(errors3.some(e => e.includes('Invalid Business Owner email'))).toBe(true);
            expect(errors3.some(e => e.includes('Invalid Assessor email'))).toBe(true);

            // Valid setup
            const row4 = {
                name: 'Test Vendor 4',
                contactName: 'Alice PoC',
                contactEmail: 'alice@test.com',
                internalOwnerName: 'Sarah Owner',
                internalOwnerEmail: 'sarah@acme.com',
                assessorName: 'Alex Assessor',
                assessorEmail: 'alex@acme.com'
            };
            const errors4 = router.validateRow(row4, 0, existingNames);
            expect(errors4).toEqual([]);
        });
    });
});
