/**
 * =============================================================================
 * Finding Promotion Service (Risk Management Module)
 * =============================================================================
 *
 * Converts flagged assessment findings into entries in the Risk Register
 * when an administrator gives the assessment a final approval decision.
 *
 * Rules (agreed in design):
 *  - Trigger: admin approves the assessment (Approved / Approved with Conditions).
 *  - Scope:   only responses with status === 'Flagged' and a severity set.
 *  - Dedupe:  skip any response whose questionId already has an OPEN risk on
 *             the same vendor — covers the reassessment case so the assessor
 *             cannot raise the same finding twice.
 *  - Defaults: if the tenant does not yet have a risk type / category suitable
 *              for auto-created findings, lazily create
 *              "Assessment Finding" + "Uncategorized" and reuse them.
 *  - Created risks are already-approved and visible to the vendor so they
 *    enter the normal remediation lifecycle immediately.
 */

class FindingPromotionService {
    constructor(db) {
        this.db = db;
        this.Risk = db.models.Risk || require('../models/Risk')(db);
        this.RiskType = db.models.RiskType || require('../models/RiskType')(db);
        this.RiskCategory = db.models.RiskCategory || require('../models/RiskCategory')(db);
        this.RiskStatusHistory = db.models.RiskStatusHistory || require('../models/RiskStatusHistory')(db);
        this.Vendor = db.models.Vendor || require('../../vendors/models/Vendor')(db);
    }

    /**
     * Lazily ensure a default risk type + category exist for auto-promoted findings.
     * These are used as placeholders; admins can reclassify individual risks later.
     */
    async ensureDefaults() {
        let type = await this.RiskType.findOne({ name: 'Assessment Finding' });
        if (!type) {
            type = await this.RiskType.create({
                name: 'Assessment Finding',
                description: 'Auto-created from assessor review findings. Reclassify as needed.',
                colorCode: '#F59E0B',
                icon: 'alert-triangle',
                isDefault: true,
                sortOrder: 100
            });
        }
        let category = await this.RiskCategory.findOne({ riskTypeId: type._id, name: 'Uncategorized' });
        if (!category) {
            category = await this.RiskCategory.create({
                riskTypeId: type._id,
                name: 'Uncategorized',
                description: 'Default bucket for auto-promoted assessment findings.',
                sortOrder: 100
            });
        }
        return { type, category };
    }

    /**
     * Build a map of questionId → existing OPEN risk for a given vendor.
     * "Open" means the risk has not been Closed/Resolved/Accepted yet.
     * Used both for dedupe during promotion and by the review UI to block
     * re-flagging a question that already has an open risk.
     */
    async getOpenRisksByQuestion(vendorId, questionIds = null) {
        const query = {
            vendorId,
            isDeleted: { $ne: true },
            currentStatus: { $nin: ['Closed', 'Resolved', 'Accepted'] },
            questionIds: { $exists: true, $ne: [] }
        };
        if (Array.isArray(questionIds) && questionIds.length > 0) {
            query.questionIds = { $in: questionIds };
        }
        const risks = await this.Risk.find(query)
            .select('_id riskId title riskLevel currentStatus adminApprovalStatus questionIds assessmentId')
            .lean();

        const map = {};
        for (const r of risks) {
            for (const qid of r.questionIds || []) {
                // Prefer the most recently identified risk if multiple exist for same question
                if (!map[qid]) map[qid] = r;
            }
        }
        return map;
    }

    /**
     * Promote every flagged finding on the given assessment into a Risk.
     * Returns { created: [...], skipped: [...] }.
     *
     * Must be called AFTER the assessment has been marked approved so the
     * identifiedDate lines up with the approval timestamp.
     */
    async promoteAssessmentFindings(assessment, approverId) {
        // Ensure vendor reference is an ObjectId regardless of whether it was populated
        const vendorId = assessment.vendorId && assessment.vendorId._id
            ? assessment.vendorId._id
            : assessment.vendorId;

        // 1. Collect flagged findings
        const flagged = (assessment.responses || []).filter(r => r.status === 'Flagged' && r.severity);
        if (flagged.length === 0) return { created: [], skipped: [] };

        // 2. Load questionnaire for question text lookup
        const Questionnaire = this.db.models.Questionnaire || require('../../assessments/models/Questionnaire')(this.db);
        const questionnaire = await Questionnaire.findById(assessment.questionnaireId).lean();
        const questionTextMap = {};
        if (questionnaire && Array.isArray(questionnaire.questions)) {
            for (const q of questionnaire.questions) {
                const key = q.questionId || (q._id && q._id.toString());
                if (key) questionTextMap[key] = q.text || q.questionText || q.label || 'Question';
            }
        }

        // 3. Dedupe against existing open risks on this vendor
        const flaggedQuestionIds = flagged.map(r => r.questionId);
        const existingMap = await this.getOpenRisksByQuestion(vendorId, flaggedQuestionIds);

        // 4. Ensure default classification records exist
        const { type, category } = await this.ensureDefaults();

        // 5. Create risks one by one (generateRiskId is not bulk-safe)
        const created = [];
        const skipped = [];
        for (const resp of flagged) {
            if (existingMap[resp.questionId]) {
                skipped.push({
                    questionId: resp.questionId,
                    existingRiskId: existingMap[resp.questionId].riskId,
                    reason: 'Open risk already exists for this question'
                });
                continue;
            }

            const questionText = questionTextMap[resp.questionId] || 'Assessment finding';
            const titleBase = questionText.length > 80 ? `${questionText.slice(0, 77)}...` : questionText;
            const latestInternalComment = (resp.internalComments && resp.internalComments.length > 0)
                ? resp.internalComments[resp.internalComments.length - 1].comment
                : '';
            const answerText = typeof resp.answer === 'string'
                ? resp.answer
                : (resp.answer != null ? JSON.stringify(resp.answer) : '—');

            const description = [
                `Flagged during assessor review of "${assessment.name}".`,
                '',
                `Question: ${questionText}`,
                '',
                `Vendor response: ${answerText}`,
                latestInternalComment ? `\nAssessor note: ${latestInternalComment}` : ''
            ].join('\n');

            // Map assessor severity → (impact, likelihood) defaults that land
            // in the right bucket when the Risk pre-save hook recomputes
            // riskLevel = f(impact*likelihood). Thresholds: Critical≥20, High≥12,
            // Medium≥6, Low<6. Admins can edit these numbers later if needed.
            const SEVERITY_SCORES = {
                Critical: { impact: 5, likelihood: 5 }, // 25
                High:     { impact: 4, likelihood: 4 }, // 16
                Medium:   { impact: 3, likelihood: 3 }, // 9
                Low:      { impact: 2, likelihood: 2 }  // 4
            };
            const scores = SEVERITY_SCORES[resp.severity] || SEVERITY_SCORES.Medium;

            try {
                const riskId = await this.Risk.generateRiskId();
                const risk = await this.Risk.create({
                    riskId,
                    title: `[${resp.severity}] ${titleBase}`,
                    description,
                    sourceType: 'Assessment',
                    vendorId,
                    assessmentId: assessment._id,
                    questionnaireId: assessment.questionnaireId,
                    questionIds: [resp.questionId],
                    riskTypeId: type._id,
                    riskCategoryId: category._id,
                    impact: scores.impact,
                    likelihood: scores.likelihood,
                    riskLevel: resp.severity,
                    currentStatus: 'Identified',
                    adminApprovalStatus: 'Approved',
                    visibleToVendor: true,
                    raisedBy: assessment.reviewedBy || approverId,
                    approvalDetails: {
                        approvedAt: new Date(),
                        approvedBy: approverId
                    },
                    identifiedDate: assessment.approved_at || new Date()
                });

                // Record history so the risk shows up in audit trails like manually-created risks
                try {
                    await this.RiskStatusHistory.create({
                        riskId: risk._id,
                        fromStatus: 'Created',
                        toStatus: 'Identified',
                        fromApprovalStatus: null,
                        toApprovalStatus: 'Approved',
                        changedBy: approverId,
                        changeType: 'status_change',
                        reason: `Auto-promoted from assessment "${assessment.name}" on final approval`
                    });
                } catch (histErr) {
                    console.warn('[FindingPromotion] Failed to write status history:', histErr.message);
                }

                created.push({
                    _id: risk._id,
                    riskId: risk.riskId,
                    questionId: resp.questionId,
                    severity: resp.severity,
                    title: risk.title
                });
            } catch (err) {
                console.error('[FindingPromotion] Failed to create risk for finding', resp.questionId, err.message);
                skipped.push({ questionId: resp.questionId, reason: `Create failed: ${err.message}` });
            }
        }

        // 6. Refresh vendor risk counts once at the end if any were created
        if (created.length > 0) {
            try {
                const vendor = await this.Vendor.findById(vendorId);
                if (vendor) {
                    const [total, open, critical, high] = await Promise.all([
                        this.Risk.countDocuments({ vendorId, isDeleted: { $ne: true } }),
                        this.Risk.countDocuments({
                            vendorId,
                            isDeleted: { $ne: true },
                            currentStatus: { $nin: ['Closed', 'Resolved', 'Accepted'] }
                        }),
                        this.Risk.countDocuments({
                            vendorId,
                            isDeleted: { $ne: true },
                            riskLevel: 'Critical',
                            currentStatus: { $nin: ['Closed', 'Resolved', 'Accepted'] }
                        }),
                        this.Risk.countDocuments({
                            vendorId,
                            isDeleted: { $ne: true },
                            riskLevel: 'High',
                            currentStatus: { $nin: ['Closed', 'Resolved', 'Accepted'] }
                        })
                    ]);
                    if (vendor.riskCounts) {
                        vendor.riskCounts.total = total;
                        vendor.riskCounts.open = open;
                        vendor.riskCounts.critical = critical;
                        vendor.riskCounts.high = high;
                        await vendor.save();
                    }
                }
            } catch (countErr) {
                console.warn('[FindingPromotion] Failed to refresh vendor risk counts:', countErr.message);
            }
        }

        return { created, skipped };
    }
}

module.exports = FindingPromotionService;
