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
        if (req.user.role === 'Business Owner' || req.user.role === 'Vendor') {
            query.$or = [
                { assignedTo: req.user._id },
                { initiatedBy: req.user._id }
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
        const assessment = await service.Assessment.findById(req.params.id);
        if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

        assessment.status = 'Sent';
        assessment.sentDate = new Date();
        await assessment.save();

        res.status(200).json({ success: true, message: 'Assessment sent successfully' });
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
        // Basic cleanup logic: find assessments where vendorId doesn't exist or is not active
        // This is a simplified version for now
        const result = await service.Assessment.deleteMany({ vendorId: null });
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
 * PUT /api/assessments/:id/approve
 * Risk Manager final approval
 */
router.put('/:id/approve', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.approve(req.params.id, req.body.notes, req.user._id);
        res.status(200).json({ success: true, message: 'Assessment approved', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/assessments/:id/reject
 * Risk Manager final rejection
 */
router.put('/:id/reject', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const result = await service.reject(req.params.id, req.body.notes, req.user._id);
        res.status(200).json({ success: true, message: 'Assessment rejected', data: result });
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

module.exports = router;
