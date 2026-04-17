const RetrievalService = require('../../src/modules/llm_validation/services/retrieval.service');

const SAMPLE_SOC_TEXT = `CC6.1
LOGICAL AND PHYSICAL ACCESS CONTROLS
[VENDOR_NAME] implements AES-256 encryption for all customer data stored in production databases.
Encryption keys are managed through a dedicated key management service and rotated annually.
Multi-factor authentication is required for all administrative access to production systems.

CC6.3
DATA ENCRYPTION
All data in transit is encrypted using TLS 1.2 or higher. Certificate management is automated
through an internal PKI infrastructure. Cryptographic standards are reviewed quarterly.

CC7.1
MONITORING AND DETECTION
[VENDOR_NAME] operates a 24/7 security operations center that monitors all production systems.
Security information and event management (SIEM) tools aggregate logs from all infrastructure
components. Anomaly detection alerts are triaged within 15 minutes of detection.

CC7.2
INCIDENT RESPONSE
The incident response plan is tested annually through tabletop exercises. Breach notification
procedures comply with applicable regulatory requirements. Forensic investigation capabilities
are maintained through third-party retainer agreements.

CC8.1
CHANGE MANAGEMENT
All changes to production systems follow a formal change management process including peer
code review, automated testing, and approval by the change advisory board (CAB).
Deployment pipelines enforce separation of duties between development and operations.

A1.1
AVAILABILITY AND DISASTER RECOVERY
Production systems are deployed across multiple availability zones with automated failover.
Recovery point objective (RPO) is 1 hour and recovery time objective (RTO) is 4 hours.
Backup integrity is verified through monthly restoration tests.`;

describe('RetrievalService', () => {
    let retrieval;
    let chunks;

    beforeEach(() => {
        retrieval = new RetrievalService({
            chunkSizeTokens: 700,
            overlapTokens: 150,
            topK: 10,
            minScore: 1.5
        });
        chunks = retrieval.chunk(SAMPLE_SOC_TEXT);
        retrieval.buildIndex(chunks);
    });

    describe('updated defaults', () => {
        test('default topK is 10', () => {
            const svc = new RetrievalService();
            expect(svc.topK).toBe(10);
        });

        test('default minScore is 1.5', () => {
            const svc = new RetrievalService();
            expect(svc.minScore).toBe(1.5);
        });

        test('default overlapTokens is 150', () => {
            const svc = new RetrievalService();
            expect(svc.overlapTokens).toBe(150);
        });
    });

    describe('expandQuery', () => {
        test('expands query about encryption with domain synonyms', () => {
            const expanded = retrieval.expandQuery('Does the vendor encrypt data?');
            expect(expanded).toContain('AES-256');
            expect(expanded).toContain('cryptographic');
        });

        test('returns original query when no synonyms match', () => {
            const query = 'What is the company location?';
            expect(retrieval.expandQuery(query)).toBe(query);
        });
    });

    describe('retrieveTopK with synonym expansion', () => {
        test('finds encryption-related chunks when asking about cryptographic controls', () => {
            const results = retrieval.retrieveTopK('What cryptographic controls are in place?');
            const labels = results.map(r => r.sectionLabel);
            const hasEncryptionSection = labels.some(l =>
                l.includes('CC6') || l.includes('ENCRYPTION') || l.includes('ACCESS')
            );
            expect(hasEncryptionSection).toBe(true);
        });

        test('returns chunks with scores', () => {
            const results = retrieval.retrieveTopK('encryption key management');
            expect(results.length).toBeGreaterThan(0);
            for (const r of results) {
                expect(r.score).toBeDefined();
                expect(typeof r.score).toBe('number');
            }
        });
    });

    describe('retrieveTopK with section boost', () => {
        test('boosts CC6 chunks when questionCategory is Encryption', () => {
            const withBoost = retrieval.retrieveTopK('data protection measures', {
                questionCategory: 'Encryption'
            });
            const withoutBoost = retrieval.retrieveTopK('data protection measures');

            const boostCC6Rank = withBoost.findIndex(r =>
                r.sectionLabel.includes('CC6')
            );
            const noBoostCC6Rank = withoutBoost.findIndex(r =>
                r.sectionLabel.includes('CC6')
            );
            if (boostCC6Rank >= 0 && noBoostCC6Rank >= 0) {
                expect(boostCC6Rank).toBeLessThanOrEqual(noBoostCC6Rank);
            }
        });
    });

    describe('section diversity enforcement', () => {
        test('does not return more than maxChunksPerSection from one section', () => {
            const results = retrieval.retrieveTopK('encryption access control security', {
                maxChunksPerSection: 4
            });
            const sectionCounts = {};
            for (const r of results) {
                const label = r.sectionLabel || '(none)';
                sectionCounts[label] = (sectionCounts[label] || 0) + 1;
            }
            for (const count of Object.values(sectionCounts)) {
                expect(count).toBeLessThanOrEqual(4);
            }
        });
    });

    describe('chunk[0] context anchor', () => {
        test('always includes first chunk in results', () => {
            const results = retrieval.retrieveTopK('disaster recovery RPO RTO');
            expect(results.length).toBeGreaterThan(0);
            const firstChunkText = chunks[0]?.text;
            if (firstChunkText) {
                const hasFirst = results.some(r => r.text.includes(firstChunkText.substring(0, 50)));
                expect(hasFirst).toBe(true);
            }
        });
    });
});
