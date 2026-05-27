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

const { superAdmin: requireSuperAdmin } = require('../../../../middleware/superAdmin');

router.use(protect);
router.use(requireSuperAdmin);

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
        body('adminName').trim().notEmpty()
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { name, adminEmail, adminName, industry, plan } = req.body;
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

            // Generate Cryptographic Activation Token (SHA-256 DB Hash + Raw Url Token)
            const crypto = require('crypto');
            const rawToken = crypto.randomBytes(32).toString('hex');
            const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
            const activationExpires = new Date(Date.now() + 5 * 60 * 60 * 1000); // 5 Hours

            const User = UserFactory(tenantDb);
            await User.create({
                name: adminName,
                email: adminEmail,
                role: 'Administrator',
                isActive: false, // Inactive until account activation
                activationToken: hashedToken,
                activationExpires
            });

            const frontendUrl = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',')[0] : 'http://localhost:3000';
            const activationLink = `${frontendUrl}/activate?tenant=${slug}&token=${rawToken}`;

            res.status(201).json({
                success: true,
                message: 'Tenant provisioned successfully. Share the activation link with the client.',
                data: newTenant,
                activationLink
            });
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

// =============================================================================
// POST /api/admin/tenants/:id/regenerate-activation
// =============================================================================
router.post('/tenants/:id/regenerate-activation', async (req, res) => {
    try {
        const { id } = req.params;
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(id);
        if (!tenant) {
            return res.status(404).json({ success: false, message: 'Tenant not found' });
        }

        // Connect to tenant DB and find the admin user
        const tenantDb = await getTenantConnection(tenant.databaseName);
        const User = UserFactory(tenantDb);

        // Find the Administrator user for this tenant (the first one, typically the original admin)
        const adminUser = await User.findOne({ role: 'Administrator' }).select('+password');
        if (!adminUser) {
            return res.status(404).json({ success: false, message: 'No administrator user found for this tenant' });
        }

        // Check if user already has a password set (account was already activated)
        if (adminUser.password && adminUser.isActive) {
            return res.status(400).json({
                success: false,
                message: `Admin user (${adminUser.email}) has already activated their account and set a password. A new activation link is not needed.`
            });
        }

        // Generate a fresh cryptographic activation token
        const crypto = require('crypto');
        const rawToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
        const activationExpires = new Date(Date.now() + 5 * 60 * 60 * 1000); // 5 Hours

        // Update the user with the new token
        adminUser.activationToken = hashedToken;
        adminUser.activationExpires = activationExpires;
        adminUser.isActive = false; // Keep inactive until they activate
        await adminUser.save({ validateModifiedOnly: true });

        const frontendUrl = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',')[0] : 'http://localhost:3000';
        const activationLink = `${frontendUrl}/activate?tenant=${tenant.slug}&token=${rawToken}`;

        res.status(200).json({
            success: true,
            message: `New activation link generated for ${adminUser.email}. Valid for 5 hours.`,
            activationLink
        });
    } catch (error) {
        console.error('[REGENERATE-ACTIVATION] Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;

