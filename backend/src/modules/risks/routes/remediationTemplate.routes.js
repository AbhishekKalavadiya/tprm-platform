/**
 * =============================================================================
 * Remediation Template Routes
 * =============================================================================
 * Mounted at /api/remediation-templates
 */
const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const RemediationTemplateService = require('../services/remediationTemplate.service');

router.use(TenantResolver);
router.use(AuthGuard);

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[remediation-template]', err);
    const status = err.code === 'TEMPLATE_NOT_FOUND' ? 404 : 500;
    res.status(status).json({ success: false, error: { code: err.code || 'INTERNAL', message: err.message } });
});

router.get('/',
    RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const list = await svc.list(req.query);
        res.json({ success: true, data: list });
    })
);

router.post('/suggest',
    RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const list = await svc.suggestForRisk(req.body.riskTypeId, req.body.riskCategoryId, req.body.riskLevel);
        res.json({ success: true, data: list });
    })
);

router.get('/:id',
    RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const t = await svc.get(req.params.id);
        if (!t) return res.status(404).json({ success: false, error: { code: 'TEMPLATE_NOT_FOUND', message: 'Not found' } });
        res.json({ success: true, data: t });
    })
);

router.post('/',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const t = await svc.create(req.body, req.user._id);
        res.json({ success: true, data: t });
    })
);

router.put('/:id',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const t = await svc.update(req.params.id, req.body);
        res.json({ success: true, data: t });
    })
);

router.delete('/:id',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.db);
        const t = await svc.softDelete(req.params.id);
        res.json({ success: true, data: t });
    })
);

module.exports = router;
