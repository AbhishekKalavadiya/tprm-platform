/**
 * =============================================================================
 * Evidence Routes (nested under /api/risks/:riskId/evidence)
 * =============================================================================
 * Parent router already applies TenantResolver + AuthGuard.
 */
const express = require('express');
const multer = require('multer');
const router = express.Router({ mergeParams: true });
const { RequirePermission } = require('../../../security/middleware/AuthGuard');
const checkEvidenceAccess = require('../../../../middleware/evidenceAccessControl');
const EvidenceService = require('../services/evidence.service');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 } // 25MB
});

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[evidence]', err);
    const status = err.code === 'EVIDENCE_NOT_FOUND' ? 404
        : err.code === 'RISK_NOT_FOUND' ? 404
        : err.code === 'FILE_TOO_LARGE' ? 413
        : err.code === 'INVALID_FILE_TYPE' ? 415
        : err.code === 'VALIDATION_FAILED' ? 400
        : 500;
    res.status(status).json({
        success: false,
        error: { code: err.code || 'INTERNAL', message: err.message }
    });
});

// GET /api/risks/:riskId/evidence
router.get('/',
    RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new EvidenceService(req.db, req.tenantId);
        const items = await svc.list(req.params.riskId);
        res.json({ success: true, data: items });
    })
);

// POST /api/risks/:riskId/evidence
router.post('/',
    RequirePermission('risks_respond'),
    upload.single('file'),
    wrap(async (req, res) => {
        const svc = new EvidenceService(req.db, req.tenantId);
        const metadata = {
            evidenceType: req.body.evidenceType,
            description: req.body.description,
            stepIndex: req.body.stepIndex !== undefined ? Number(req.body.stepIndex) : undefined
        };
        const evidence = await svc.upload(req.params.riskId, req.file, req.user, metadata);
        res.status(201).json({ success: true, data: evidence });
    })
);

// PUT /api/risks/:riskId/evidence/:evidenceId
router.put('/:evidenceId',
    RequirePermission('risks_respond'),
    checkEvidenceAccess,
    wrap(async (req, res) => {
        const svc = new EvidenceService(req.db, req.tenantId);
        const evidence = await svc.updateMetadata(req.params.evidenceId, req.user, req.body);
        res.json({ success: true, data: evidence });
    })
);

// DELETE /api/risks/:riskId/evidence/:evidenceId
router.delete('/:evidenceId',
    RequirePermission('risks_respond'),
    checkEvidenceAccess,
    wrap(async (req, res) => {
        const svc = new EvidenceService(req.db, req.tenantId);
        const evidence = await svc.softDelete(req.params.evidenceId, req.user);
        res.json({ success: true, data: evidence });
    })
);

// POST /api/risks/:riskId/evidence/:evidenceId/validate
router.post('/:evidenceId/validate',
    RequirePermission('risks_manage'),
    checkEvidenceAccess,
    wrap(async (req, res) => {
        const svc = new EvidenceService(req.db, req.tenantId);
        const evidence = await svc.validate(req.params.evidenceId, req.user, req.body);
        res.json({ success: true, data: evidence });
    })
);

module.exports = router;
