/**
 * =============================================================================
 * Tenant Routes - Database-Per-Tenant Architecture
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');
const { getMasterConnection } = require('../config/masterDb');
const MasterTenantSchema = require('../models/MasterTenant');

router.use(protect);

// GET /api/tenants/settings
router.get('/settings', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(req.tenantId).select('name settings dataElementOptions');

        if (!tenant) {
            return res.status(404).json({ success: false, message: 'Tenant not found' });
        }

        res.status(200).json({
            success: true,
            data: {
                settings: tenant.settings,
                dataElementOptions: tenant.dataElementOptions
            }
        });

    } catch (error) {
        console.error('Get tenant settings error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving settings', error: error.message });
    }
});

// PUT /api/tenants/settings/data-elements
router.put('/settings/data-elements',
    authorizePermission('users_manage'), // Admin only
    [
        body('dataElementOptions').isArray().withMessage('Data Element Options must be an array of strings')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
            }

            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

            const tenant = await MasterTenant.findById(req.tenantId);

            if (!tenant) {
                return res.status(404).json({ success: false, message: 'Tenant not found' });
            }

            tenant.dataElementOptions = req.body.dataElementOptions;
            await tenant.save();

            res.status(200).json({
                success: true,
                message: 'Data Element options updated successfully',
                data: { dataElementOptions: tenant.dataElementOptions }
            });

        } catch (error) {
            console.error('Update data elements error:', error);
            res.status(500).json({ success: false, message: 'Error updating data elements', error: error.message });
        }
    }
);

module.exports = router;
