/**
 * =============================================================================
 * Assessment Routes (Assessments Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const AssessmentService = require('../services/assessment.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

/**
 * GET /api/assessments
 */
router.get('/', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const query = {};
        if (req.query.vendorId) query.vendorId = req.query.vendorId;

        // Role-Based Access Control for List
        // Business Owners and Vendors should only see assessments relevant to them
        if (req.user.role === 'Business Owner') {
            // Business Owners should see:
            // 1. Assessments assigned to them
            // 2. Assessments they initiated
            // 3. Assessments for vendors they own (internalOwner)

            let Vendor;
            try {
                Vendor = req.db.model('Vendor');
            } catch (error) {
                // Fallback if model requires loading (though factory should be registered)
                const VendorFactory = require('../../vendors/models/Vendor');
                Vendor = VendorFactory(req.db);
            }

            const myVendors = await Vendor.find({ internalOwner: req.user._id }).select('_id');
            const myVendorIds = myVendors.map(v => v._id);

            query.$or = [
                { assignedTo: req.user._id },
                { initiatedBy: req.user._id },
                { vendorId: { $in: myVendorIds } }
            ];
        } else if (req.user.role === 'Vendor') {
            let Vendor;
            try {
                Vendor = req.db.model('Vendor');
            } catch (error) {
                const VendorFactory = require('../../vendors/models/Vendor');
                Vendor = VendorFactory(req.db);
            }

            const myVendors = await Vendor.find({
                $or: [
                    { contactEmail: req.user.email },
                    ...(req.user.vendorId ? [{ _id: req.user.vendorId }] : [])
                ]
            }).select('_id');
            
            const myVendorIds = myVendors.map(v => v._id);

            query.assessmentType = 'Vendor'; // Vendors should strictly ONLY see Vendor-type assessments
            query.$or = [
                { assignedTo: req.user._id },
                { initiatedBy: req.user._id },
                { vendorId: { $in: myVendorIds } }
            ];
        }

        const assessments = await service.Assessment.find(query)
            .populate('vendorId', 'name')
            .populate('questionnaireId', 'title')
            .sort({ createdAt: -1 })
            .limit(20);

        res.status(200).json({
            success: true,
            count: assessments.length,
            data: { assessments }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/vendor/:vendorId/findings
 * Returns all flagged/identified findings across assessments for a vendor.
 * Each finding includes the question text, answer, severity, assessment name, and date.
 */
router.get('/vendor/:vendorId/findings', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessments = await service.Assessment.find({
            vendorId: req.params.vendorId
        })
            .populate('questionnaireId', 'title questions sections')
            .sort({ createdAt: -1 });

        const findings = [];
        for (const assessment of assessments) {
            if (!assessment.responses || assessment.responses.length === 0) continue;

            // Build question text lookup from questionnaire
            const questionMap = {};
            const questionnaire = assessment.questionnaireId;
            if (questionnaire && questionnaire.questions && Array.isArray(questionnaire.questions)) {
                for (const q of questionnaire.questions) {
                    // questionId is a string field, text is the question text
                    const key = q.questionId || q._id?.toString();
                    questionMap[key] = q.text || q.questionText || q.label || 'Unknown Question';
                }
            }

            // Extract flagged responses
            for (const resp of assessment.responses) {
                if (resp.status === 'Flagged' || resp.severity) {
                    findings.push({
                        _id: resp._id,
                        assessmentId: assessment._id,
                        assessmentName: assessment.name,
                        assessmentType: assessment.assessmentType,
                        assessmentStatus: assessment.status,
                        questionId: resp.questionId,
                        questionText: questionMap[resp.questionId] || 'Question',
                        answer: resp.answer,
                        severity: resp.severity || 'Medium',
                        status: resp.status,
                        comment: resp.comment,
                        internalComments: resp.internalComments || [],
                        identifiedDate: assessment.submittedDate || assessment.createdAt,
                        score: resp.score
                    });
                }
            }
        }

        res.status(200).json({
            success: true,
            data: { findings, total: findings.length }
        });
    } catch (error) {
        console.error('[Assessment Routes] GET /vendor/:vendorId/findings error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/promote-findings
 * Manually re-run finding-to-risk promotion for an assessment. Useful for
 * historical assessments that were approved before the auto-promotion
 * feature shipped, or to reprocess after fixing data. Idempotent — the
 * dedupe logic guarantees no duplicates against already-open risks.
 */
router.post('/:id/promote-findings', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.Assessment.findById(req.params.id).populate('vendorId');
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        // Diagnostic summary before promotion so the caller can see exactly what the service saw
        const flagged = (assessment.responses || []).filter(r => r.status === 'Flagged' && r.severity);
        const flaggedWithoutSeverity = (assessment.responses || []).filter(r => r.status === 'Flagged' && !r.severity);
        const withSeverityNotFlagged = (assessment.responses || []).filter(r => r.severity && r.status !== 'Flagged');

        const FindingPromotionService = require('../../risks/services/findingPromotion.service');
        const promoter = new FindingPromotionService(req.db);
        const result = await promoter.promoteAssessmentFindings(assessment, req.user._id);

        res.status(200).json({
            success: true,
            message: `Promotion complete: ${result.created.length} created, ${result.skipped.length} skipped`,
            data: {
                ...result,
                diagnostics: {
                    assessmentStatus: assessment.status,
                    totalResponses: (assessment.responses || []).length,
                    flaggedWithSeverity: flagged.length,
                    flaggedButNoSeverity: flaggedWithoutSeverity.length,
                    severityButNotFlagged: withSeverityNotFlagged.length
                }
            }
        });
    } catch (error) {
        console.error('[Assessment Routes] POST promote-findings error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/:id/existing-finding-risks
 * Returns a map of { questionId: {riskId, _id, title, riskLevel, currentStatus} }
 * for every question on this assessment's vendor that already has an OPEN risk.
 * Used by the assessor review UI to block re-flagging the same finding.
 */
router.get('/:id/existing-finding-risks', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.Assessment.findById(req.params.id).select('vendorId responses questionnaireId');
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        const FindingPromotionService = require('../../risks/services/findingPromotion.service');
        const promoter = new FindingPromotionService(req.db);
        const map = await promoter.getOpenRisksByQuestion(assessment.vendorId);

        res.status(200).json({ success: true, data: { existingRisks: map } });
    } catch (error) {
        console.error('[Assessment Routes] GET existing-finding-risks error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/:id
 */
router.get('/:id', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.getById(req.params.id);
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        res.status(200).json({ success: true, data: { assessment } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments
 * Create a new assessment
 */
router.post('/', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.create(req.body, req.user._id);
        res.status(201).json({ success: true, message: 'Assessment created', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/send
 * Send assessment to vendor or owner
 */
router.put('/:id/send', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.sendVendorQuestionnaire(req.params.id, req.user._id);

        res.status(200).json({ success: true, message: 'Assessment sent successfully', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/assessments/cleanup/orphaned
 */
router.delete('/cleanup/orphaned', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const Vendor = req.db.model('Vendor');

        // Only ACTIVE vendors are valid — soft-deleted (isActive: false) vendors are treated as orphaned
        const activeVendorIds = (await Vendor.find({ isActive: true }, '_id').lean()).map(v => v._id);

        // Find assessments where:
        // 1. vendorId is null/undefined, OR
        // 2. vendorId references a vendor that no longer exists OR is inactive/soft-deleted
        const orphanedFilter = {
            $or: [
                { vendorId: null },
                { vendorId: { $exists: false } },
                { vendorId: { $nin: activeVendorIds } }
            ]
        };

        const orphanedCount = await service.Assessment.countDocuments(orphanedFilter);
        const result = await service.Assessment.deleteMany(orphanedFilter);

        console.log(`[Cleanup] Deleted ${result.deletedCount} orphaned assessments (${activeVendorIds.length} active vendors found)`);
        res.status(200).json({ success: true, data: { deletedCount: result.deletedCount } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/assessments/:id
 */
router.delete('/:id', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        await service.Assessment.findByIdAndDelete(req.params.id);
        res.status(200).json({ success: true, message: 'Assessment deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/responses
 * Save draft responses
 */
router.put('/:id/responses', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.updateResponses(req.params.id, req.body.responses, req.user._id);
        res.status(200).json({ success: true, message: 'Responses saved', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/submit
 * Final vendor/owner submission
 */
router.put('/:id/submit', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.submitAssessment(req.params.id, req.user._id);
        res.status(200).json({ success: true, message: 'Assessment submitted', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/assessor-submit
 * Assessor rating and review
 */
router.put('/:id/assessor-submit', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.assessorSubmit(req.params.id, req.body, req.user._id);
        res.status(200).json({ success: true, message: 'Assessor rating submitted', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/review-save
 * Draft saving of assessor findings (flags/comments)
 */
router.put('/:id/review-save', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.updateAssessorReview(req.params.id, req.body, req.user._id);
        res.status(200).json({ success: true, message: 'Review findings saved', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/approve-decision
 * Administrator Final Approval (Outcomes A, B, C)
 */
router.put('/:id/approve-decision', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const { decision, notes, reassessment_date } = req.body; // decision: 'Approved', 'Approved with Conditions', 'Rejected'
        const result = await service.approveAssessment(req.params.id, decision, notes, req.user._id, reassessment_date);
        res.status(200).json({ success: true, message: `Assessment ${decision}`, data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/return
 * Return assessment to vendor for clarification
 */
router.put('/:id/return', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.returnToVendor(req.params.id, req.body.notes, req.user._id);
        res.status(200).json({ success: true, message: 'Assessment returned to vendor', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/start-review
 * Transition from Submitted to Under Review
 */
router.put('/:id/start-review', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.startReview(req.params.id, req.user._id);
        res.status(200).json({ success: true, message: 'Review started', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/submit (DEPRECATED - keep for compatibility if needed temporarily)
 */
router.post('/:id/submit', RequirePermission('assessments_view'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        if (req.query.finalize === 'true') {
            const result = await service.submitAssessment(req.params.id, req.user._id);
            return res.status(200).json({ success: true, message: 'Assessment submitted', data: result });
        }
        const result = await service.updateResponses(req.params.id, req.body.responses, req.user._id);
        res.status(200).json({ success: true, message: 'Responses saved', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Approval Workflow Endpoints (Dedicated)
// =============================================================================

/**
 * POST /api/assessments/:id/approve
 * Approve an assessment. Updates vendor to "Approved - Active".
 */
router.post('/:id/approve', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.approveAssessment(
            req.params.id,
            'Approved',
            req.body.notes || '',
            req.user._id
        );

        // Load updated vendor for response
        const Vendor = req.db.model('Vendor');
        const vendor = await Vendor.findById(result.vendorId);

        res.status(200).json({
            success: true,
            message: 'Assessment approved successfully',
            data: { assessment: result, vendor }
        });
    } catch (error) {
        const status = error.message.includes('Cannot') ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/approve-with-conditions
 * Approve with conditions. Notes are required.
 */
router.post('/:id/approve-with-conditions', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const { notes } = req.body;
        if (!notes || !notes.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Notes are required when approving with conditions'
            });
        }

        const service = new AssessmentService(req.db);
        const result = await service.approveAssessment(
            req.params.id,
            'Approved with Conditions',
            notes,
            req.user._id
        );

        const Vendor = req.db.model('Vendor');
        const vendor = await Vendor.findById(result.vendorId);

        res.status(200).json({
            success: true,
            message: 'Assessment approved with conditions',
            data: { assessment: result, vendor }
        });
    } catch (error) {
        const status = error.message.includes('Cannot') ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/reject
 * Reject an assessment. Notes (rejection reason) are required.
 * Updates vendor to "Rejected".
 */
router.post('/:id/reject', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const { notes } = req.body;
        if (!notes || !notes.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason is required'
            });
        }

        const service = new AssessmentService(req.db);
        const result = await service.approveAssessment(
            req.params.id,
            'Rejected',
            notes,
            req.user._id
        );

        const Vendor = req.db.model('Vendor');
        const vendor = await Vendor.findById(result.vendorId);

        res.status(200).json({
            success: true,
            message: 'Assessment rejected',
            data: { assessment: result, vendor }
        });
    } catch (error) {
        const status = error.message.includes('Cannot') ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Stage Transition & Action Endpoints
// =============================================================================

/**
 * POST /api/assessments/:id/advance-stage
 * Generic advance stage (use with caution, preferred specific actions below)
 */
router.post('/:id/advance-stage', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.advanceStage(req.params.id, req.body.targetStage, req.user._id);
        res.status(200).json({ success: true, message: 'Stage advanced', data: assessment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/complete-inherent-risk
 */
router.post('/:id/complete-inherent-risk', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.completeInherentRisk(req.params.id, req.body, req.user._id);
        res.status(200).json({ success: true, message: 'Inherent risk completed', data: assessment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/send-vendor-questionnaire
 */
router.post('/:id/send-vendor-questionnaire', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.sendVendorQuestionnaire(req.params.id, req.user._id);
        res.status(200).json({ success: true, message: 'Vendor questionnaire sent', data: assessment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/submit-review
 */
router.post('/:id/submit-review', RequirePermission('assessments_review'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.submitReview(req.params.id, req.body, req.user._id);
        res.status(200).json({ success: true, message: 'Review submitted', data: assessment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/approve
 */
router.post('/:id/approve', RequirePermission('assessments_approve'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const assessment = await service.approveAssessment(req.params.id, req.body, req.user._id);
        res.status(200).json({ success: true, message: 'Assessment approved', data: assessment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
