const DynamicProductExtractor = require('../../src/modules/llm_validation/services/dynamicProductExtractor.service');

// Simulates already-masked SOC text (after Passes A-D)
const MASKED_SOC_TEXT = `
[ORG_1] SYSTEM DESCRIPTION

[VENDOR_NAME] provides cloud-based infrastructure services to customers worldwide.
The production environment runs on EC2 instances across multiple availability zones.
Data is stored in S3 buckets with server-side encryption enabled.
Application logs are aggregated using CloudWatch and forwarded to the SIEM platform.

CC6.1
LOGICAL AND PHYSICAL ACCESS CONTROLS

Access to EC2 instances is restricted to authorized personnel via SSH key pairs.
Security groups act as virtual firewalls controlling inbound and outbound traffic.
All S3 bucket policies enforce least-privilege access using IAM roles.
CloudWatch alarms trigger automated responses when anomalous activity is detected.

CC7.1
MONITORING AND DETECTION

[VENDOR_NAME] operates a 24/7 security operations center that monitors all production systems.
GuardDuty continuously analyzes VPC flow logs, DNS logs, and CloudTrail events.
Anomaly detection alerts from GuardDuty are triaged within 15 minutes.
All API calls are logged via CloudTrail with tamper-evident log integrity validation.
CloudTrail logs are retained for 365 days in a separate audit account.
GuardDuty findings are reviewed weekly by the security team.

CC8.1
CHANGE MANAGEMENT

All changes follow a formal SDLC process with peer code review.
Deployments to production EC2 instances use automated CI/CD pipelines.
Configuration changes to S3 bucket policies require CAB approval.
Infrastructure is provisioned using DynaForm templates stored in version control.

A1.1
AVAILABILITY AND DISASTER RECOVERY

Production workloads on EC2 span multiple availability zones with automated failover.
S3 data is replicated across three availability zones by default.
Recovery procedures are tested quarterly using CloudWatch dashboards for monitoring.
The TLS 1.2 protocol is used for all data in transit encryption.
AES-256 algorithm provides encryption at rest for all S3 objects.
`;

describe('DynamicProductExtractor', () => {
    let extractor;

    beforeEach(() => {
        extractor = new DynamicProductExtractor({ minFrequency: 3 });
    });

    describe('basic extraction', () => {
        test('detects EC2 as a product (ALL-CAPS, 4+ occurrences)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).toContain('EC2');
        });

        test('detects S3 as a product (ALL-CAPS, 5+ occurrences)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).toContain('S3');
        });

        test('detects CloudWatch as a product (PascalCase, 4+ occurrences)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).toContain('CloudWatch');
        });

        test('detects CloudTrail as a product (PascalCase, 3+ occurrences)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).toContain('CloudTrail');
        });

        test('detects GuardDuty as a product (PascalCase, 3+ occurrences)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).toContain('GuardDuty');
        });
    });

    describe('allowlist filtering', () => {
        test('does NOT mask TLS (in generic allowlist)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('TLS');
        });

        test('does NOT mask AES (in generic allowlist)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('AES');
        });

        test('does NOT mask IAM (in generic allowlist)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('IAM');
        });

        test('does NOT mask SDLC (in generic allowlist)', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('SDLC');
        });

        test('does NOT mask SOC control IDs like CC6, CC7, CC8', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('CC6');
            expect(terms).not.toContain('CC7');
            expect(terms).not.toContain('CC8');
        });
    });

    describe('frequency filtering', () => {
        test('does NOT mask terms appearing fewer than 3 times', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            const terms = result.products.map(p => p.term);
            // DynaForm appears only once — should NOT be masked
            expect(terms).not.toContain('DynaForm');
        });

        test('respects custom minFrequency', () => {
            const strictExtractor = new DynamicProductExtractor({ minFrequency: 5 });
            const result = strictExtractor.extract(MASKED_SOC_TEXT);
            // With frequency >= 5, fewer products should be detected
            const lenientResult = extractor.extract(MASKED_SOC_TEXT);
            expect(result.products.length).toBeLessThanOrEqual(lenientResult.products.length);
        });
    });

    describe('context-based exclusion', () => {
        test('does NOT mask terms where >50% occurrences are in tech context', () => {
            // A term that only appears near "protocol", "algorithm", etc.
            const techText = `
                The TLS protocol provides secure communication.
                We use TLS for all connections.
                TLS certificates are rotated annually.
                All endpoints require TLS encryption.
            `;
            const result = extractor.extract(techText);
            const terms = result.products.map(p => p.term);
            expect(terms).not.toContain('TLS');
        });
    });

    describe('masking output', () => {
        test('replaces product names with numbered placeholders', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            expect(result.maskedText).not.toMatch(/\bEC2\b(?![A-Z_0-9]*\])/);
            expect(result.maskedText).toContain('[PRODUCT_');
        });

        test('continues numbering from existingProductCount', () => {
            const result = extractor.extract(MASKED_SOC_TEXT, { existingProductCount: 85 });
            // First product should be [PRODUCT_86]
            expect(result.maskedText).toContain('[PRODUCT_86]');
            expect(result.maskedText).not.toContain('[PRODUCT_1]');
        });

        test('generates detection records for each product', () => {
            const result = extractor.extract(MASKED_SOC_TEXT);
            expect(result.detections.length).toBeGreaterThan(0);
            for (const det of result.detections) {
                expect(det.entityType).toBe('PRODUCT');
                expect(det.detectorSource).toBe('dynamic_product_extractor');
                expect(det.confidence).toBe(0.85);
            }
        });
    });

    describe('placeholder safety', () => {
        test('does NOT mask text inside existing placeholders', () => {
            const textWithPlaceholders = `
                [VENDOR_NAME] uses EC2 instances.
                EC2 is deployed in production.
                Another EC2 reference here.
                [ORG_1] also uses EC2.
            `;
            const result = extractor.extract(textWithPlaceholders);
            // VENDOR and ORG inside brackets should NOT be touched
            expect(result.maskedText).toContain('[VENDOR_NAME]');
            expect(result.maskedText).toContain('[ORG_1]');
        });
    });
});
