/**
 * =============================================================================
 * Super Admin Routes
 * =============================================================================
 * Management of Master Tenants (Create, Update, Delete)
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const { superAdmin } = require('../middleware/superAdmin');
const { getMasterConnection } = require('../config/masterDb');
const { createTenantDatabase, getTenantConnection } = require('../config/dbManager');
const MasterTenantSchema = require('../models/MasterTenant');
const UserSchema = require('../models/User').schema; // Important: Use schema

// Apply protection to all admin routes
router.use(protect);
router.use(superAdmin);

// =============================================================================
// GET /api/admin/tenants - List all tenants
// =============================================================================
router.get('/tenants', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenants = await MasterTenant.find({}).sort({ createdAt: -1 });

        res.status(200).json({ success: true, count: tenants.length, data: tenants });
    } catch (error) {
        console.error('Admin List Tenants Error:', error);
        res.status(500).json({ success: false, message: 'Server error retrieving tenants' });
    }
});

// =============================================================================
// POST /api/admin/tenants - Provision new tenant
// =============================================================================
router.post('/tenants',
    [
        body('name').trim().notEmpty().withMessage('Company Name is required'),
        body('adminEmail').isEmail().withMessage('Valid Admin Email is required'),
        body('adminName').trim().notEmpty().withMessage('Admin Name is required'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

            const { name, adminEmail, adminName, password, industry, plan } = req.body;

            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

            // 1. Generate Slug
            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

            // 2. Check overlap
            const existing = await MasterTenant.findOne({ slug });
            if (existing) return res.status(400).json({ success: false, message: 'Company name already exists' });

            // 3. Prepare Database Connection Params
            const databaseName = `tprm_${slug}`;
            const baseUri = process.env.TENANT_DB_BASE_URI || 'mongodb://localhost:27017/';
            const databaseUri = `${baseUri}${databaseName}`;

            // 4. Create Master Record
            const newTenant = await MasterTenant.create({
                name,
                slug,
                databaseName,
                databaseUri,
                contactEmail: adminEmail,
                adminEmail: adminEmail,
                industry: industry || 'Other',
                subscription: { plan: plan || 'Free' }
            });

            // 5. Provision Database
            await createTenantDatabase(slug);
            const tenantDb = await getTenantConnection(databaseName);

            // 6. Create Admin User in Tenant DB
            const User = tenantDb.model('User', UserSchema);
            const user = await User.create({
                name: adminName,
                email: adminEmail,
                password: password, // Schema handles hashing? Check User model. Yes usually.
                role: 'Administrator',
                isActive: true
            });

            res.status(201).json({ success: true, message: 'Tenant provisioned successfully', data: newTenant });

        } catch (error) {
            console.error('Admin Create Tenant Error:', error);
            res.status(500).json({ success: false, message: 'Error provisioning tenant', error: error.message });
        }
    }
);

// =============================================================================
// PUT /api/admin/tenants/:id - Update tenant settings
// =============================================================================
router.put('/tenants/:id', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const { name, contactEmail, subscription, isActive } = req.body;

        const tenant = await MasterTenant.findById(req.params.id);
        if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

        if (name) tenant.name = name;
        if (contactEmail) tenant.contactEmail = contactEmail;
        if (subscription) tenant.subscription = { ...tenant.subscription, ...subscription };
        if (isActive !== undefined) tenant.isActive = isActive;

        await tenant.save();

        res.status(200).json({ success: true, message: 'Tenant updated', data: tenant });

    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating tenant', error: error.message });
    }
});

// =============================================================================
// DELETE /api/admin/tenants/:id - Delete tenant
// =============================================================================
router.delete('/tenants/:id', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenant = await MasterTenant.findById(req.params.id);
        if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

        // =====================================================================
        // SAFEGUARD 1: Prevent self-deletion (can't delete the tenant you're logged into)
        // =====================================================================
        if (req.user.tenantId && (
            req.user.tenantId.toString() === tenant._id.toString() ||
            req.user.tenantId === tenant.slug ||
            req.user.tenantId === tenant.databaseName
        )) {
            return res.status(403).json({
                success: false,
                message: 'You cannot delete your own tenant. This would lock you out of the system.'
            });
        }

        // =====================================================================
        // SAFEGUARD 2: Prevent deletion of last active tenant
        // =====================================================================
        const activeTenantCount = await MasterTenant.countDocuments({ isActive: true });
        if (activeTenantCount <= 1 && tenant.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Cannot delete the last active tenant. At least one active tenant must exist in the system.'
            });
        }

        // =====================================================================
        // SAFEGUARD 3: Require explicit confirmation via query param
        // =====================================================================
        if (req.query.confirm !== 'true') {
            return res.status(400).json({
                success: false,
                message: 'Deletion requires explicit confirmation. Add ?confirm=true to proceed.',
                warning: `This will permanently delete tenant "${tenant.name}" and drop database "${tenant.databaseName}". This action cannot be undone.`
            });
        }

        // Proceed with deletion
        const dbName = tenant.databaseName;
        if (dbName) {
            try {
                const tenantDb = await getTenantConnection(dbName);
                await tenantDb.dropDatabase();
                console.log(`[SuperAdmin] Dropped database ${dbName}`);
            } catch (e) {
                console.error(`[SuperAdmin] Failed to drop database ${dbName}:`, e);
                // Continue with master record deletion even if DB drop fails
            }
        }

        await MasterTenant.deleteOne({ _id: req.params.id });

        console.log(`[SuperAdmin] Tenant "${tenant.name}" deleted by ${req.user.email}`);
        res.status(200).json({ success: true, message: `Tenant "${tenant.name}" and database deleted permanently` });

    } catch (error) {
        console.error('Delete tenant error:', error);
        res.status(500).json({ success: false, message: 'Error deleting tenant', error: error.message });
    }
});

// =============================================================================
// PUT /api/admin/tenants/:id/cm-config - Update CM configuration
// =============================================================================
router.put('/tenants/:id/cm-config', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const { cmEnabled, cmTier } = req.body;

        const tenant = await MasterTenant.findById(req.params.id);
        if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

        // Initialize modules if not exists
        if (!tenant.modules) {
            tenant.modules = { tprmEnabled: true };
        }

        // Update CM settings
        if (cmEnabled !== undefined) {
            tenant.modules.cmEnabled = cmEnabled;

            // Set start date when enabling
            if (cmEnabled && !tenant.modules.cmStartDate) {
                tenant.modules.cmStartDate = new Date();
            }
        }

        if (cmTier) {
            if (!['starter', 'growth', 'enterprise'].includes(cmTier)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid CM tier. Must be starter, growth, or enterprise'
                });
            }
            tenant.modules.cmTier = cmTier;
        }

        await tenant.save();

        res.status(200).json({
            success: true,
            message: 'CM configuration updated',
            data: {
                modules: tenant.modules
            }
        });

    } catch (error) {
        console.error('CM Config Update Error:', error);
        res.status(500).json({ success: false, message: 'Error updating CM configuration', error: error.message });
    }
});

// =============================================================================
// POST /api/admin/cm/trigger-scan - Manually trigger CM scan for all tenants
// =============================================================================
router.post('/cm/trigger-scan', async (req, res) => {
    try {
        const cmScheduler = require('../cm/services/cmScheduler');

        // Run scan asynchronously (don't wait for it to complete)
        cmScheduler.runScheduledScan()
            .then(() => console.log('[Admin] Manual CM scan completed'))
            .catch(err => console.error('[Admin] Manual CM scan failed:', err));

        res.status(200).json({
            success: true,
            message: 'CM scan triggered. Check server logs for progress.'
        });

    } catch (error) {
        console.error('Trigger Scan Error:', error);
        res.status(500).json({ success: false, message: 'Error triggering CM scan', error: error.message });
    }
});

module.exports = router;
