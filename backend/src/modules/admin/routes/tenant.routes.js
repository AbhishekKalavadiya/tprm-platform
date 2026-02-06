/**
 * =============================================================================
 * Tenant Routes (Admin Module)
 * =============================================================================
 * Tenant-scoped settings management.
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');
const { getMasterConnection } = require('../../../../config/masterDb');
const MasterTenantSchema = require('../models/MasterTenant');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

// GET /api/tenants/settings
router.get('/settings', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(req.tenantId).select('name settings dataElementOptions');
        if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

        res.status(200).json({ success: true, data: { settings: tenant.settings, dataElementOptions: tenant.dataElementOptions } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/tenants/settings/data-elements
router.put('/settings/data-elements', RequirePermission('users_manage'), [
    body('dataElementOptions').isArray()
], async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(req.tenantId);
        tenant.dataElementOptions = req.body.dataElementOptions;
        await tenant.save();

        res.status(200).json({ success: true, data: { dataElementOptions: tenant.dataElementOptions } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
