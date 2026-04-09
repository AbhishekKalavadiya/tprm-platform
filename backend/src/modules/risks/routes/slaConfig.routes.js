/**
 * =============================================================================
 * SLA Configuration Routes
 * =============================================================================
 * Mounted at /api/admin/remediation-sla
 */
const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const SlaConfigService = require('../services/slaConfig.service');

router.use(TenantResolver);
router.use(AuthGuard);

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[sla-config]', err);
    res.status(500).json({ success: false, error: { code: err.code || 'INTERNAL', message: err.message } });
});

// GET /api/admin/remediation-sla
router.get('/',
    RequirePermission('settings_manage'),
    wrap(async (req, res) => {
        const svc = new SlaConfigService(req.db);
        const cfg = await svc.get();
        res.json({ success: true, data: cfg });
    })
);

// PUT /api/admin/remediation-sla
router.put('/',
    RequirePermission('settings_manage'),
    wrap(async (req, res) => {
        const svc = new SlaConfigService(req.db);
        const cfg = await svc.update(req.body, req.user._id);
        res.json({ success: true, data: cfg });
    })
);

module.exports = router;
