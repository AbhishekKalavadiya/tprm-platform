/**
 * =============================================================================
 * Risk Routes (Risk Management Module)
 * =============================================================================
 * 
 * Main routes for risk CRUD, approval workflow, vendor response, and validation.
 */

const express = require('express');
const router = express.Router();
const RiskService = require('../services/risk.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const remediationRoutes = require('./remediation.routes');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// Risk CRUD Operations
// =============================================================================

/**
 * GET /api/risks
 * List risks with filtering (role-based access control applied in service)
 */
router.get('/', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const pagination = {
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 20
        };

        const result = await service.getRisks(req.query, req.user, pagination);

        res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error('[Risk Routes] GET / error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/stats
 * Get risk statistics for dashboard
 */
router.get('/stats', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const stats = await service.getRiskStats(req.query);

        res.status(200).json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('[Risk Routes] GET /stats error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/pending-approval
 * Get risks pending admin approval (Admin/Risk Manager only)
 */
router.get('/pending-approval', RequirePermission('risks_approve'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const pagination = {
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 20
        };

        const result = await service.getPendingApproval(pagination);

        res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error('[Risk Routes] GET /pending-approval error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/:id
 * Get single risk by ID
 */
router.get('/:id', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.getById(req.params.id, req.user);

        if (!risk) {
            return res.status(404).json({ success: false, message: 'Risk not found' });
        }

        res.status(200).json({
            success: true,
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] GET /:id error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/:id/history
 * Get status history for a risk
 */
router.get('/:id/history', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const history = await service.getStatusHistory(req.params.id);

        res.status(200).json({
            success: true,
            data: { history }
        });
    } catch (error) {
        console.error('[Risk Routes] GET /:id/history error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/:id/comments
 * Get comments for a risk
 */
router.get('/:id/comments', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const comments = await service.getComments(req.params.id, req.user);

        res.status(200).json({
            success: true,
            data: { comments }
        });
    } catch (error) {
        console.error('[Risk Routes] GET /:id/comments error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/risks/assessment/:assessmentId
 * Get risks for a specific assessment
 */
router.get('/assessment/:assessmentId', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const pagination = {
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 100 // Higher limit for assessment count
        };

        const result = await service.getRisks({ assessmentId: req.params.assessmentId }, req.user, pagination);

        res.status(200).json({
            success: true,
            data: result.risks, // Provide data field as expected by AssessmentDetail.tsx
            ...result
        });
    } catch (error) {
        console.error('[Risk Routes] GET /assessment/:id error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks
 * Create a new risk (Draft state). If submitForApproval flag is true,
 * automatically submit for admin review.
 */
router.post('/', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        let risk = await service.createRisk(req.body, req.user._id);

        // If the user chose "Submit for Approval" from the form, transition
        // the risk from Draft → Pending Admin Review in the same request.
        if (req.body.submitForApproval) {
            risk = await service.submitForApproval(risk._id, req.user._id);
        }

        res.status(201).json({
            success: true,
            message: req.body.submitForApproval
                ? 'Risk created and submitted for approval'
                : 'Risk created as draft',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST / error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/comments
 * Add a comment to a risk
 */
router.post('/:id/comments', RequirePermission('risks_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const comment = await service.addComment(req.params.id, req.user._id, req.body);

        res.status(201).json({
            success: true,
            message: 'Comment added',
            data: { comment }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/comments error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/risks/:id
 * Update a risk. If submitForApproval flag is true and risk is in Draft/Rejected,
 * also submit for approval.
 */
router.put('/:id', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        let risk = await service.updateRisk(req.params.id, req.body, req.user._id);

        // Re-submit for approval if the risk was in Draft/Rejected and user
        // clicked "Submit for Approval"
        if (req.body.submitForApproval && ['Draft', 'Rejected'].includes(risk.adminApprovalStatus)) {
            // Reset to Draft first if it was Rejected, so submitForApproval works
            if (risk.adminApprovalStatus === 'Rejected') {
                risk.adminApprovalStatus = 'Draft';
                await risk.save();
            }
            risk = await service.submitForApproval(risk._id, req.user._id);
        }

        res.status(200).json({
            success: true,
            message: req.body.submitForApproval
                ? 'Risk updated and submitted for approval'
                : 'Risk updated successfully',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] PUT /:id error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/risks/:id
 * Soft delete a risk
 */
router.delete('/:id', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        await service.deleteRisk(req.params.id, req.user._id);

        res.status(200).json({
            success: true,
            message: 'Risk deleted successfully'
        });
    } catch (error) {
        console.error('[Risk Routes] DELETE /:id error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Two-Stage Approval Workflow
// =============================================================================

/**
 * POST /api/risks/:id/submit
 * Submit risk for admin approval
 */
router.post('/:id/submit', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.submitForApproval(req.params.id, req.user._id);

        res.status(200).json({
            success: true,
            message: 'Risk submitted for approval',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/submit error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/approve
 * Admin approves risk (makes visible to vendor)
 */
router.post('/:id/approve', RequirePermission('risks_approve'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.approveRisk(req.params.id, req.user._id, req.body.notes);

        res.status(200).json({
            success: true,
            message: 'Risk approved and now visible to vendor',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/approve error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/reject
 * Admin rejects risk
 */
router.post('/:id/reject', RequirePermission('risks_approve'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.rejectRisk(req.params.id, req.user._id, req.body.reason);

        res.status(200).json({
            success: true,
            message: 'Risk rejected',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/reject error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/accept
 * Admin formally accepts risk (without remediation)
 */
router.post('/:id/accept', RequirePermission('risks_approve'), async (req, res) => {
    try {
        const { justification, conditions, reviewDate } = req.body;
        const service = new RiskService(req.db);
        const risk = await service.acceptRisk(req.params.id, req.user._id, justification, conditions, reviewDate);

        res.status(200).json({
            success: true,
            message: 'Risk formally accepted',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/accept error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Vendor Response & Remediation
// =============================================================================

/**
 * POST /api/risks/:id/respond
 * Vendor responds to risk with remediation plan
 */
router.post('/:id/respond', RequirePermission('risks_respond'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.vendorRespond(req.params.id, req.user._id, req.body);

        res.status(200).json({
            success: true,
            message: 'Response submitted',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/respond error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/ready-for-validation
 * Vendor marks risk as ready for validation
 */
router.post('/:id/ready-for-validation', RequirePermission('risks_respond'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.markReadyForValidation(req.params.id, req.user._id, req.body.notes);

        res.status(200).json({
            success: true,
            message: 'Marked as ready for validation',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/ready-for-validation error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/validate
 * Assessor validates fix and resolves risk
 */
router.post('/:id/validate', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const { validationNotes, residualRisk } = req.body;
        const service = new RiskService(req.db);
        const risk = await service.validateAndResolve(req.params.id, req.user._id, validationNotes, residualRisk);

        res.status(200).json({
            success: true,
            message: 'Risk validated and resolved',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/validate error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risks/:id/reopen
 * Reopen a resolved/accepted risk
 */
router.post('/:id/reopen', RequirePermission('risks_manage'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const risk = await service.reopenRisk(req.params.id, req.user._id, req.body.reason);

        res.status(200).json({
            success: true,
            message: 'Risk reopened',
            data: { risk }
        });
    } catch (error) {
        console.error('[Risk Routes] POST /:id/reopen error:', error.message);
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Vendor Workflow Integration
// =============================================================================

/**
 * GET /api/risks/vendor/:vendorId/workflow-status
 * Check if vendor can progress past Risk Management stage
 */
router.get('/vendor/:vendorId/workflow-status', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const service = new RiskService(req.db);
        const status = await service.checkVendorWorkflowBlocking(req.params.vendorId);

        res.status(200).json({
            success: true,
            data: status
        });
    } catch (error) {
        console.error('[Risk Routes] GET /vendor/:vendorId/workflow-status error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Mount Remediation Workflow Routes (nested under /:riskId)
// =============================================================================
router.use('/:riskId', remediationRoutes);
router.use('/:riskId/evidence', require('./evidence.routes'));

module.exports = router;
