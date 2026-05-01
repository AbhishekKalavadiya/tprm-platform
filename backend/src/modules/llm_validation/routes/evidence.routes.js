/**
 * =============================================================================
 * Evidence Intelligence Routes
 * =============================================================================
 *
 * Mounted at /api/assessments/:id/evidence/*
 */

const express = require('express');
const router = express.Router({ mergeParams: true });
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const ValidationEngineService = require('../services/validationEngine.service');
const EvidenceExtractionService = require('../services/evidenceExtraction.service');
const ContradictionDetectorService = require('../services/contradictionDetector.service');
const EvidenceScoringService = require('../services/evidenceScoring.service');

router.use(TenantResolver);
router.use(AuthGuard);

// Feature flag gate
router.use((req, res, next) => {
    if (process.env.LLM_VALIDATION_ENABLED !== 'true') {
        return res.status(503).json({ success: false, message: 'LLM validation is not enabled.' });
    }
    next();
});

/**
 * POST /api/assessments/:id/evidence/extract
 * Trigger evidence extraction on the latest approved sanitized document.
 */
router.post('/extract', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const engine = new ValidationEngineService(req.db);
        const latestJob = await engine.getLatestJob(req.params.id);

        if (!latestJob || !latestJob.sanitizedDocumentId) {
            return res.status(400).json({ success: false, message: 'No sanitized document found. Upload and approve a document first.' });
        }

        // Clean up any stuck/failed records for this assessment so a fresh run can start
        const DocumentIntelligence = req.db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(req.db);
        await DocumentIntelligence.deleteMany({
            assessmentId: req.params.id,
            status: { $in: ['extracting', 'extracted', 'detecting_contradictions', 'failed'] }
        });

        // Fire and forget — frontend polls /intelligence
        engine.runEvidenceIntelligence(
            latestJob.sanitizedDocumentId,
            req.params.id,
            req.user._id
        ).catch(err => {
            console.error('[Evidence] Extraction error:', err.message);
        });

        res.status(200).json({
            success: true,
            message: 'Evidence extraction started'
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/:id/evidence/intelligence
 * Get the latest evidence intelligence for this assessment.
 */
router.get('/intelligence', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const extraction = new EvidenceExtractionService(req.db);
        const intel = await extraction.getForAssessment(req.params.id);

        // Detect stale processing records (stuck > 10 minutes)
        if (intel && ['extracting', 'extracted', 'detecting_contradictions'].includes(intel.status)) {
            const staleMinutes = (Date.now() - new Date(intel.updatedAt).getTime()) / 60000;
            if (staleMinutes > 15) {
                const DocumentIntelligence = req.db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(req.db);
                await DocumentIntelligence.findByIdAndUpdate(intel._id, {
                    status: 'failed',
                    error: 'Processing timed out — the extraction was interrupted or took too long. Please retry.'
                });
                intel.status = 'failed';
                intel.error = 'Processing timed out — the extraction was interrupted or took too long. Please retry.';
            }
        }

        res.status(200).json({ success: true, data: intel });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/assessments/:id/evidence/vendor-history
 * Get all evidence intelligence records for a vendor (drift detection).
 */
router.get('/vendor-history', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const { vendorId } = req.query;
        if (!vendorId) {
            return res.status(400).json({ success: false, message: 'vendorId query parameter required' });
        }

        const extraction = new EvidenceExtractionService(req.db);
        const records = await extraction.getAllForVendor(vendorId);

        res.status(200).json({ success: true, data: records });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PATCH /api/assessments/:id/evidence/contradictions/:contradictionId
 * Update contradiction status (acknowledge, resolve, dismiss).
 */
router.patch('/contradictions/:contradictionId', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const { status, note } = req.body;
        if (!status || !['acknowledged', 'resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status must be one of: acknowledged, resolved, dismissed' });
        }

        const DocumentIntelligence = req.db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(req.db);
        const intel = await DocumentIntelligence.findOne({
            assessmentId: req.params.id,
            'contradictions._id': req.params.contradictionId
        });

        if (!intel) {
            return res.status(404).json({ success: false, message: 'Contradiction not found' });
        }

        const detector = new ContradictionDetectorService(req.db);
        const contradiction = await detector.updateContradictionStatus(
            intel._id,
            req.params.contradictionId,
            status,
            req.user._id,
            note
        );

        // Recalculate evidence score after resolution
        if (status === 'resolved' || status === 'dismissed') {
            const scoring = new EvidenceScoringService(req.db);
            await scoring.score(intel._id).catch(err => {
                console.warn('[Evidence] Score recalc failed:', err.message);
            });
        }

        res.status(200).json({ success: true, data: contradiction });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/evidence/reset
 * Cancel/reset a stuck or failed evidence intelligence run.
 */
router.post('/reset', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const DocumentIntelligence = req.db.models.DocumentIntelligence || require('../models/DocumentIntelligence')(req.db);
        await DocumentIntelligence.deleteMany({
            assessmentId: req.params.id,
            status: { $in: ['extracting', 'extracted', 'detecting_contradictions', 'failed'] }
        });
        res.status(200).json({ success: true, message: 'Evidence intelligence reset. You can run it again.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/assessments/:id/evidence/rescore
 * Manually recalculate evidence score.
 */
router.post('/rescore', RequirePermission('llm_validation_run'), async (req, res) => {
    try {
        const extraction = new EvidenceExtractionService(req.db);
        const intel = await extraction.getForAssessment(req.params.id);

        if (!intel) {
            return res.status(404).json({ success: false, message: 'No evidence intelligence found' });
        }

        const scoring = new EvidenceScoringService(req.db);
        const result = await scoring.score(intel._id);

        res.status(200).json({ success: true, data: result });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

module.exports = router;
