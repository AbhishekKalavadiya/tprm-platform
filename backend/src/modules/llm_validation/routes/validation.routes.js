/**
 * =============================================================================
 * LLM Validation Routes
 * =============================================================================
 *
 * Mounted at /api/assessments/:id/llm-validation/*
 * All routes require TenantResolver + AuthGuard + RequirePermission('llm_validation_run').
 * All routes gate on LLM_VALIDATION_ENABLED env var.
 */

const express = require('express');
const router = express.Router({ mergeParams: true }); // mergeParams to access :id from parent mount
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const ValidationEngineService = require('../services/validationEngine.service');
const { createUploadMiddleware } = require('../middleware/uploadMiddleware');

// =============================================================================
// Middleware Chain
// =============================================================================
router.use(TenantResolver);
router.use(AuthGuard);

// Feature flag gate
router.use((req, res, next) => {
    if (process.env.LLM_VALIDATION_ENABLED !== 'true') {
        return res.status(503).json({
            success: false,
            message: 'LLM validation is not enabled. Set LLM_VALIDATION_ENABLED=true to activate.'
        });
    }
    next();
});

// =============================================================================
// Helper: load assessment and verify ownership
// =============================================================================
async function loadAssessment(req) {
    const AssessmentModel = req.db.models.Assessment || require('../../assessments/models/Assessment')(req.db);
    const assessment = await AssessmentModel.findById(req.params.id);
    if (!assessment) return null;
    return assessment;
}

// =============================================================================
// Routes
// =============================================================================

/**
 * POST /api/assessments/:id/llm-validation/upload
 * Upload a compliance document, run sanitization, return sanitized doc metadata.
 */
router.post('/upload', RequirePermission('llm_validation_run'), (req, res, next) => {
    const upload = createUploadMiddleware();
    upload(req, res, async (err) => {
        if (err) {
            const message = err.code === 'LIMIT_FILE_SIZE'
                ? `File too large. Max ${process.env.LLM_VALIDATION_MAX_UPLOAD_MB || 25}MB.`
                : err.message;
            return res.status(400).json({ success: false, message });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded. Use field name "complianceDocument".' });
        }

        try {
            const assessment = await loadAssessment(req);
            if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found' });

            const VendorModel = req.db.models.Vendor || require('../../vendors/models/Vendor')(req.db);
            const vendor = await VendorModel.findById(assessment.vendorId).lean();
            if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

            const engine = new ValidationEngineService(req.db);
            const { job, sanitizedDoc, parseWarnings } = await engine.uploadAndSanitize(
                assessment, vendor, req.file, req.user._id
            );

            res.status(200).json({
                success: true,
                message: 'Document sanitized successfully',
                data: {
                    jobId: job._id,
                    docId: sanitizedDoc._id,
                    status: job.status,
                    statistics: sanitizedDoc.statistics,
                    parseWarnings: parseWarnings || []
                }
            });
        } catch (error) {
            console.error('[LLM-Validation] Upload error:', error.message);
            res.status(500).json({ success: false, message: error.message });
        }
    });
});

/**
 * GET /api/assessments/:id/llm-validation/sanitized/:docId
 * Fetch sanitized text + metadata for preview modal.
 */
router.get('/sanitized/:docId', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        const doc = await engine.getSanitizedDocument(req.params.docId);
        if (!doc) return res.status(404).json({ success: false, message: 'Sanitized document not found' });

        res.status(200).json({ success: true, data: doc });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/llm-validation/approve-sanitization/:docId
 * Mark sanitized document as approved by assessor.
 */
router.post('/approve-sanitization/:docId', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        const doc = await engine.approveSanitization(req.params.docId, req.user._id);

        res.status(200).json({
            success: true,
            message: 'Sanitization approved',
            data: { docId: doc._id, approved: doc.approved }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/llm-validation/run
 * Start the LLM validation job. Requires an approved sanitized document.
 */
router.post('/run', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);

        // Find the latest job for this assessment
        const latestJob = await engine.getLatestJob(req.params.id);
        if (!latestJob) {
            return res.status(400).json({ success: false, message: 'No sanitized document found. Upload first.' });
        }
        if (latestJob.status === 'running') {
            return res.status(409).json({ success: false, message: 'Validation already running for this assessment.' });
        }
        if (latestJob.status !== 'awaiting_approval' && latestJob.status !== 'completed' && latestJob.status !== 'completed_partial' && latestJob.status !== 'aborted_budget' && latestJob.status !== 'failed') {
            return res.status(400).json({ success: false, message: `Cannot run from job status: ${latestJob.status}` });
        }

        // Check sanitized doc is approved
        const SanitizedDocument = req.db.models.SanitizedDocument || require('../models/SanitizedDocument')(req.db);
        const doc = await SanitizedDocument.findById(latestJob.sanitizedDocumentId);
        if (!doc || !doc.approved) {
            return res.status(400).json({ success: false, message: 'Sanitized document must be approved before running validation.' });
        }

        // Run asynchronously — return job ID immediately, frontend polls /status
        const jobId = latestJob._id;

        // Fire and forget (but catch errors)
        engine.runValidation(jobId, req.user._id).catch(err => {
            console.error('[LLM-Validation] Run error:', err.message);
        });

        res.status(200).json({
            success: true,
            message: 'Validation started',
            data: { jobId }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/:id/llm-validation/status
 * Poll latest validation job status.
 */
router.get('/status', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        const job = await engine.getLatestJob(req.params.id);

        if (!job) {
            return res.status(200).json({ success: true, data: null });
        }

        res.status(200).json({ success: true, data: job });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/llm-validation/suggestions/:questionId/accept
 * Accept an LLM suggestion — pre-fills severity + appends to internal comments.
 */
router.post('/suggestions/:questionId/accept', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        const resp = await engine.acceptSuggestion(req.params.id, req.params.questionId, req.user._id);

        res.status(200).json({
            success: true,
            message: 'Suggestion accepted',
            data: { questionId: req.params.questionId, severity: resp.severity, status: resp.llmSuggestion.status }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/llm-validation/suggestions/:questionId/dismiss
 * Dismiss an LLM suggestion with a reason.
 */
router.post('/suggestions/:questionId/dismiss', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const { reason } = req.body;
        if (!reason || !reason.trim()) {
            return res.status(400).json({ success: false, message: 'Dismissal reason is required' });
        }

        const engine = new ValidationEngineService(req.db);
        const resp = await engine.dismissSuggestion(req.params.id, req.params.questionId, req.user._id, reason);

        res.status(200).json({
            success: true,
            message: 'Suggestion dismissed',
            data: { questionId: req.params.questionId, status: resp.llmSuggestion.status }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/assessments/:id/llm-validation/document/:docId
 * Manual purge of a sanitized document.
 */
router.delete('/document/:docId', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        await engine.deleteDocument(req.params.docId);

        res.status(200).json({ success: true, message: 'Document deleted' });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

module.exports = router;
