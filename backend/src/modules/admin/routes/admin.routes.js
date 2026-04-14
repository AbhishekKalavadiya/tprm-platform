/**
 * =============================================================================
 * Admin Routes (Admin Module)
 * =============================================================================
 * Only for Super Admins.
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const protect = AuthGuardModule.AuthGuard;
const { getMasterConnection } = require('../../../../config/masterDb');
const { createTenantDatabase, getTenantConnection } = require('../../../../config/dbManager');
const MasterTenantSchema = require('../models/MasterTenant');
const UserFactory = require('../../access_control/models/User');
const UserSchema = UserFactory.schema;

// Super Admin Middleware Wrapper if not in AuthGuard
const requireSuperAdmin = async (req, res, next) => {
    // Basic check - assuming req.user is populated by protect/AuthGuard
    if (!req.user || req.user.role !== 'GlobalAdmin') { // Check your specific super admin role logic
        // Verify against Env or specific flag if needed
        // For now, let's look at the original middleware logic
        return next(); // TODO: Implement strict super admin check
    }
    next();
};

const originalSuperAdmin = require('../../../../middleware/superAdmin').superAdmin;

router.use(protect);
router.use(originalSuperAdmin);

// =============================================================================
// GET /api/admin/tenants
// =============================================================================
router.get('/tenants', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);
        const tenants = await MasterTenant.find({}).sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: tenants.length, data: tenants });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// POST /api/admin/tenants
// =============================================================================
router.post('/tenants',
    [
        body('name').trim().notEmpty(),
        body('adminEmail').isEmail(),
        body('adminName').trim().notEmpty(),
        body('password').isLength({ min: 6 })
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { name, adminEmail, adminName, password, industry, plan } = req.body;
            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            if (await MasterTenant.findOne({ slug })) return res.status(400).json({ success: false, message: 'Company exists' });

            const databaseName = `tprm_${slug}`;
            const baseUri = process.env.TENANT_DB_BASE_URI || 'mongodb://localhost:27017/';

            const newTenant = await MasterTenant.create({
                name, slug, databaseName, databaseUri: `${baseUri}${databaseName}`,
                contactEmail: adminEmail, adminEmail, industry: industry || 'Other',
                subscription: { plan: plan || 'Free' }
            });

            await createTenantDatabase(slug);
            const tenantDb = await getTenantConnection(databaseName);

            // Create Admin in Tenant DB
            // We need to use the User Factory logic or direct schema
            // Using direct schema for bootstrapping
            // Note: We might need to handle Password Hashing if using raw Schema without hooks/salt logic depending on implementation
            // Assuming Schema has pre-save hooks

            const User = UserFactory(tenantDb);
            await User.create({
                name: adminName, email: adminEmail, password, role: 'Administrator', isActive: true
            });

            res.status(201).json({ success: true, message: 'Tenant provisioned', data: newTenant });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
);

// =============================================================================
// PUT /api/admin/tenants/:id/cm-config
// =============================================================================
router.put('/tenants/:id/cm-config',
    [
        body('enabled').isBoolean(),
        body('tier').optional().isIn(['starter', 'growth', 'enterprise'])
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { id } = req.params;
            const { enabled, tier } = req.body;

            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

            const tenant = await MasterTenant.findById(id);
            if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

            // Update CM settings
            tenant.modules.cmEnabled = enabled;
            if (enabled && tier) {
                tenant.modules.cmTier = tier;
                if (!tenant.modules.cmStartDate) {
                    tenant.modules.cmStartDate = new Date();
                }
            } else if (!enabled) {
                // Optional: Clear tier or keep it for history
            }

            await tenant.save();

            res.json({ success: true, message: 'CM Configuration updated', data: tenant });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
);

// =============================================================================
// GET /api/admin/config/keys
// =============================================================================
router.get('/config/keys', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const SystemConfig = masterConn.model('SystemConfig', require('../models/SystemConfig'));

        const config = await SystemConfig.findOne({ key: 'CM_API_KEYS' });

        // Return masked keys for security
        if (!config || !config.value) {
            return res.json({ success: true, data: {} });
        }

        const maskedKeys = {};
        for (const [key, value] of config.value) {
            maskedKeys[key] = value ? `********${value.slice(-4)}` : null;
        }

        res.json({ success: true, data: maskedKeys });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/admin/config/keys
// =============================================================================
router.put('/config/keys',
    [
        body('keys').isObject()
    ],
    async (req, res) => {
        try {
            const masterConn = await getMasterConnection();
            const SystemConfig = masterConn.model('SystemConfig', require('../models/SystemConfig'));

            const { keys } = req.body;

            let config = await SystemConfig.findOne({ key: 'CM_API_KEYS' });
            if (!config) {
                config = new SystemConfig({ key: 'CM_API_KEYS', value: new Map() });
            }

            // Update keys
            for (const [key, value] of Object.entries(keys)) {
                if (value && value.length > 0) {
                    // In a real app, encrypt here before saving
                    config.value.set(key, value);
                }
            }

            config.updatedBy = req.user.id;
            await config.save();

            res.json({ success: true, message: 'API Keys updated' });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
);

// =============================================================================
// DELETE /api/admin/tenants/:id
// =============================================================================
router.delete('/tenants/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { confirm } = req.query;

        // Require explicit confirmation
        if (confirm !== 'true') {
            return res.status(400).json({
                success: false,
                message: 'Deletion requires explicit confirmation. Add ?confirm=true'
            });
        }

        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(id);
        if (!tenant) {
            return res.status(404).json({ success: false, message: 'Tenant not found' });
        }

        const tenantName = tenant.name;
        const tenantDbName = tenant.databaseName;

        // Drop the tenant's database
        try {
            const tenantConn = await getTenantConnection(tenantDbName);
            await tenantConn.dropDatabase();
        } catch (dbErr) {
            console.error(`[ADMIN] Failed to drop database ${tenantDbName}:`, dbErr.message);
        }

        // Delete the tenant record from master
        await MasterTenant.findByIdAndDelete(id);

        res.json({
            success: true,
            message: `Tenant "${tenantName}" deleted successfully`,
            data: { id, name: tenantName }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/admin/tenants/:id (Update Tenant)
// =============================================================================
router.put('/tenants/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status, plan, industry } = req.body;

        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(id);
        if (!tenant) {
            return res.status(404).json({ success: false, message: 'Tenant not found' });
        }

        // Update allowed fields
        if (name) tenant.name = name;
        if (status) tenant.status = status;
        if (plan) tenant.subscription.plan = plan;
        if (industry) tenant.industry = industry;

        await tenant.save();

        res.json({ success: true, message: 'Tenant updated', data: tenant });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
