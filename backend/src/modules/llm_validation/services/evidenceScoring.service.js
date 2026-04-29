/**
 * =============================================================================
 * Evidence Scoring Service (Evidence Intelligence)
 * =============================================================================
 *
 * Computes an evidence confidence score (0-100) for a vendor based on:
 *   - Document freshness (25%): How recent is the compliance document
 *   - Document completeness (25%): How many findings were extracted
 *   - Contradiction penalty (30%): Each contradiction lowers the score
 *   - Evidence coverage (20%): What % of questionnaire questions have supporting evidence
 *
 * Updates both the DocumentIntelligence record and the Vendor.evidenceScore field.
 */

class EvidenceScoringService {
    constructor(db) {
        this.db = db;
        this.DocumentIntelligence = db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);
        this.Assessment = db.models.Assessment || require('../../assessments/models/Assessment')(db);
    }

    /**
     * Calculate and store evidence score for a completed DocumentIntelligence record.
     * @param {string} intelId - DocumentIntelligence._id
     * @returns {{ score, breakdown }}
     */
    async score(intelId) {
        const intel = await this.DocumentIntelligence.findById(intelId);
        if (!intel) throw new Error('DocumentIntelligence record not found');
        if (intel.status !== 'completed') throw new Error(`Cannot score: status is "${intel.status}"`);

        const assessment = await this.Assessment.findById(intel.assessmentId).lean();
        const totalQuestions = assessment ? assessment.responses.length : 0;

        // Count questions that have supporting evidence
        let questionsWithEvidence = 0;
        if (assessment && assessment.responses) {
            questionsWithEvidence = assessment.responses.filter(
                r => r.llmSuggestion && r.llmSuggestion.socStatus === 'found_consistent'
            ).length;
        }

        // Calculate document age in months
        const auditEnd = intel.documentMeta.auditPeriodEnd;
        let documentAgeMonths = 0;
        if (auditEnd) {
            const ageMs = Date.now() - new Date(auditEnd).getTime();
            documentAgeMonths = Math.max(0, ageMs / (30.44 * 24 * 60 * 60 * 1000));
        }

        // Count only open contradictions for penalty
        const openContradictions = intel.contradictions.filter(
            c => c.status === 'open' || c.status === 'acknowledged'
        ).length;

        const breakdown = this._calculateBreakdown({
            documentAgeMonths,
            findingsCount: intel.findings.length,
            contradictionCount: openContradictions,
            questionsWithEvidence,
            totalQuestions
        });

        const score = Math.max(0, Math.min(100, Math.round(
            breakdown.documentFreshness * 0.25 +
            breakdown.documentCompleteness * 0.25 +
            breakdown.contradictionPenalty * 0.30 +
            breakdown.evidenceCoverage * 0.20
        )));

        // Store on intelligence record
        intel.evidenceScore = { score, breakdown };
        await intel.save();

        // Update vendor's evidence score
        await this.Vendor.findByIdAndUpdate(intel.vendorId, {
            evidenceScore: score,
            evidenceScoreUpdatedAt: new Date()
        });

        // Update vendor's evidence document count
        const docCount = await this.DocumentIntelligence.countDocuments({
            vendorId: intel.vendorId,
            status: 'completed'
        });
        await this.Vendor.findByIdAndUpdate(intel.vendorId, {
            evidenceDocumentCount: docCount
        });

        console.log(`[EvidenceScoring] Vendor ${intel.vendorId} evidence score: ${score}/100`);

        return { score, breakdown };
    }

    _calculateBreakdown({ documentAgeMonths, findingsCount, contradictionCount, questionsWithEvidence, totalQuestions }) {
        // Freshness: 100 if < 6 months, linear decay to 0 at 24 months
        let documentFreshness;
        if (documentAgeMonths <= 6) documentFreshness = 100;
        else if (documentAgeMonths >= 24) documentFreshness = 0;
        else documentFreshness = Math.round(100 - ((documentAgeMonths - 6) / 18) * 100);

        // Completeness: 10+ findings = 100
        const documentCompleteness = Math.min(100, Math.round((findingsCount / 10) * 100));

        // Contradiction penalty: -15 per open contradiction
        const contradictionPenalty = Math.max(0, 100 - (contradictionCount * 15));

        // Coverage: % of questions with evidence
        const evidenceCoverage = totalQuestions > 0
            ? Math.round((questionsWithEvidence / totalQuestions) * 100)
            : 0;

        return { documentFreshness, documentCompleteness, contradictionPenalty, evidenceCoverage };
    }
}

module.exports = EvidenceScoringService;
