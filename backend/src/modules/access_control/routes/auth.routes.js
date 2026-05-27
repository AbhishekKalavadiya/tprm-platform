/**
 * =============================================================================
 * Auth Routes (Access Control Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const Joi = require('joi');
const rateLimit = require('express-rate-limit');
const AuthService = require('../services/auth.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const validateRequest = require('../../../security/middleware/ValidationMiddleware');

// Rate limiters for public auth endpoints
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,                   // 10 attempts per window
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' }
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,                    // 5 registrations per hour per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many registration attempts. Please try again later.' }
});

// =============================================================================
// Validation Schemas
// =============================================================================

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+={[}\]|:;"'<,>.?\/\\~`]).{8,}$/;

const registerSchema = Joi.object({
    name: Joi.string().required().trim(),
    email: Joi.string().email().required(),
    password: Joi.string().pattern(passwordRegex).required().messages({
        'string.pattern.base': 'Password must be at least 8 characters and contain at least one lowercase letter, one uppercase letter, one digit, and one special character.'
    }),
    companyName: Joi.string().optional().allow(''),
    role: Joi.string().optional() // Optional for initial setup
});

const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
});

// =============================================================================
// Public Routes
// =============================================================================

/**
 * Register new Tenant & User (DISABLED - Provisioning done by Super Admin)
 */
router.post('/register', registerLimiter, async (req, res) => {
    return res.status(403).json({
        success: false,
        message: 'Public registration is disabled. Tenant database provisioning must be performed by the platform Super Admin.'
    });
});

/**
 * Login
 * NOTE: We check for x-tenant-id to optimize, but it is not strictly required strictly for login (global search fallback).
 */
router.post('/login', loginLimiter, validateRequest(loginSchema), async (req, res) => {
    try {
        // Manual Tenant Resolution for Login Optimization
        let tenantContext = null;
        if (req.headers['x-tenant-id']) {
            // We can't reuse TenantResolver middleware easily here because it blocks on failure
            // So we might need a "TryResolve" logic or just use AuthService to handle it if passed
            // For now, let's rely on Global Login if not resolved by middleware, 
            // BUT if we want to use the optimized path, we need the DB connection.

            // FAST PATH: If client sends ID, use it.
            // Note: In a real refactor, we would separate TenantResolver into a utility function too.
        }

        const result = await AuthService.login(req.body.email, req.body.password, null);

        if (!result) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                token: result.token,
                user: {
                    id: result.user._id,
                    name: result.user.name,
                    email: result.user.email,
                    role: result.user.role,
                    tenantId: result.tenant._id,
                    isSuperAdmin: result.user.email.toLowerCase() === (process.env.SUPER_ADMIN_EMAIL || '').toLowerCase()
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Protected Routes
// =============================================================================

/**
 * Get Current User (Me)
 * Requires Tenant Context AND Auth Token
 */
router.get('/me', TenantResolver, AuthGuard, async (req, res) => {
    try {
        // req.user is already hydrated by AuthGuard
        // req.tenant is already hydrated by TenantResolver

        res.status(200).json({
            success: true,
            data: {
                user: {
                    ...req.user.toObject(),
                    isSuperAdmin: req.user.email.toLowerCase() === (process.env.SUPER_ADMIN_EMAIL || '').toLowerCase()
                },
                tenant: req.tenant,
                featureFlags: {
                    llmValidationEnabled: process.env.LLM_VALIDATION_ENABLED === 'true'
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// DEV-ONLY: Vendor Password Reset (for testing workaround)
// =============================================================================
router.post('/dev-vendor-reset', async (req, res) => {
    try {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({ success: false, message: 'Not available in production' });
        }

        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const { getMasterConnection } = require('../../../../config/masterDb');
        const { getTenantConnection } = require('../../../../config/dbManager');
        const MasterTenantSchema = require('../../admin/models/MasterTenant');
        const UserModelFactory = require('../models/User');

        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
        const tenants = await MasterTenant.find({ isActive: true });

        let found = false;
        for (const tenant of tenants) {
            const db = await getTenantConnection(tenant.databaseName);
            const User = UserModelFactory(db);
            const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
            
            if (user) {
                console.log(`[DEV-RESET] Found user ${email} in DB: ${db.name}`);
                console.log(`[DEV-RESET] Old password hash: ${user.password ? user.password.substring(0, 15) : 'NONE'}`);
                
                user.password = 'Vendor123!';
                user.isActive = true;
                await user.save();
                
                // Verify the hash after save
                const verify = await User.findById(user._id).select('+password');
                console.log(`[DEV-RESET] New password hash: ${verify.password ? verify.password.substring(0, 15) : 'NONE'}`);
                
                const bcrypt = require('bcryptjs');
                const testMatch = await bcrypt.compare('Vendor123!', verify.password);
                console.log(`[DEV-RESET] Password verification test: ${testMatch}`);

                found = true;
                return res.status(200).json({
                    success: true,
                    message: `Password reset for ${email} in tenant ${tenant.databaseName}`,
                    data: { 
                        email, 
                        password: 'Vendor123!', 
                        tenant: tenant.databaseName,
                        passwordVerified: testMatch
                    }
                });
            }
        }

        if (!found) {
            return res.status(404).json({
                success: false,
                message: `User ${email} not found in any tenant database`,
                tenantsSearched: tenants.map(t => t.databaseName)
            });
        }
    } catch (error) {
        console.error('[DEV-RESET] Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// DEV-ONLY: Create Vendor User directly (for testing workaround)
// =============================================================================
router.post('/dev-vendor-create', async (req, res) => {
    try {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({ success: false, message: 'Not available in production' });
        }

        const { email, name, tenant: tenantSlug } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const { getMasterConnection } = require('../../../../config/masterDb');
        const { getTenantConnection } = require('../../../../config/dbManager');
        const MasterTenantSchema = require('../../admin/models/MasterTenant');
        const UserModelFactory = require('../models/User');

        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

        // If tenant specified, use that one; otherwise list available tenants
        let tenant;
        if (tenantSlug) {
            tenant = await MasterTenant.findOne({ 
                isActive: true, 
                $or: [
                    { databaseName: tenantSlug },
                    { databaseName: `tprm_${tenantSlug}` },
                    { slug: tenantSlug }
                ]
            });
        } else {
            // Pick the first active tenant, or list them
            const tenants = await MasterTenant.find({ isActive: true });
            if (tenants.length === 0) {
                return res.status(404).json({ success: false, message: 'No active tenants found' });
            }
            if (tenants.length > 1) {
                return res.status(400).json({
                    success: false,
                    message: 'Multiple tenants found. Specify which one with "tenant" in the request body.',
                    availableTenants: tenants.map(t => ({ name: t.name, databaseName: t.databaseName, slug: t.slug }))
                });
            }
            tenant = tenants[0];
        }

        if (!tenant) {
            return res.status(404).json({ success: false, message: `Tenant "${tenantSlug}" not found` });
        }

        const db = await getTenantConnection(tenant.databaseName);
        const User = UserModelFactory(db);

        // Check if user already exists
        let user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        
        if (user) {
            // Reset password if exists
            console.log(`[DEV-CREATE] User ${email} already exists in ${db.name}, resetting password...`);
            user.password = 'Vendor123!';
            user.isActive = true;
            await user.save();
        } else {
            // Create new user
            console.log(`[DEV-CREATE] Creating vendor user ${email} in DB: ${db.name}`);
            user = await User.create({
                name: name || email.split('@')[0],
                email: email.toLowerCase(),
                password: 'Vendor123!',
                role: 'Vendor',
                isActive: true
            });
        }

        // Verify password hash
        const verify = await User.findById(user._id).select('+password');
        const bcrypt = require('bcryptjs');
        const testMatch = await bcrypt.compare('Vendor123!', verify.password);
        
        console.log(`[DEV-CREATE] User ID: ${user._id}`);
        console.log(`[DEV-CREATE] Password hash: ${verify.password.substring(0, 15)}...`);
        console.log(`[DEV-CREATE] Password verification: ${testMatch}`);

        res.status(200).json({
            success: true,
            message: user.isNew !== false ? `Created vendor user ${email}` : `Reset vendor user ${email}`,
            data: {
                email: email.toLowerCase(),
                password: 'Vendor123!',
                tenant: tenant.databaseName,
                userId: user._id,
                passwordVerified: testMatch
            }
        });
    } catch (error) {
        console.error('[DEV-CREATE] Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// GET /api/auth/activation-status
// =============================================================================
router.get('/activation-status', async (req, res) => {
    try {
        const { tenant, token } = req.query;
        if (!tenant || !token) {
            return res.status(400).json({ success: false, message: 'Tenant and token parameters are required.' });
        }

        const { getTenantConnection } = require('../../../../config/dbManager');
        const UserModelFactory = require('../models/User');

        const databaseName = tenant.startsWith('tprm_') ? tenant : `tprm_${tenant}`;
        const db = await getTenantConnection(databaseName);

        const crypto = require('crypto');
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const User = UserModelFactory(db);
        const user = await User.findOne({
            activationToken: hashedToken,
            activationExpires: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({ success: false, message: 'This activation link is invalid or has expired. Please contact your platform administrator.' });
        }

        res.status(200).json({
            success: true,
            data: {
                email: user.email,
                name: user.name
            }
        });
    } catch (error) {
        console.error('[ACTIVATION-STATUS] Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// POST /api/auth/activate
// =============================================================================
router.post('/activate', async (req, res) => {
    try {
        const { tenant, token, password } = req.body;
        if (!tenant || !token || !password) {
            return res.status(400).json({ success: false, message: 'Tenant, token, and password are required.' });
        }

        // Backend Password Requirement Validation (matches frontend checks)
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+={[}\]|:;"'<,>.?\/\\~`]).{8,}$/;
        if (!passwordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters and contain at least one lowercase letter, one uppercase letter, one digit, and one special character.'
            });
        }

        const { getTenantConnection } = require('../../../../config/dbManager');
        const UserModelFactory = require('../models/User');

        const databaseName = tenant.startsWith('tprm_') ? tenant : `tprm_${tenant}`;
        const db = await getTenantConnection(databaseName);

        const crypto = require('crypto');
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const User = UserModelFactory(db);
        const user = await User.findOne({
            activationToken: hashedToken,
            activationExpires: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({ success: false, message: 'This activation link is invalid or has expired. Please contact your platform administrator.' });
        }

        // Update password and activate user
        user.password = password;
        user.isActive = true;
        user.activationToken = undefined;
        user.activationExpires = undefined;
        await user.save();

        // Get Master Tenant context to generate JWT Token
        const { getMasterConnection } = require('../../../../config/masterDb');
        const MasterTenantSchema = require('../../admin/models/MasterTenant');
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
        
        const masterTenant = await MasterTenant.findOne({ slug: tenant });
        if (!masterTenant) {
            return res.status(404).json({ success: false, message: 'Tenant record not found in Master DB.' });
        }

        // Generate Session Token
        const tokenString = AuthService.generateToken(user, masterTenant);

        res.status(200).json({
            success: true,
            message: 'Account activated successfully.',
            data: {
                token: tokenString,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    tenantId: masterTenant._id,
                    isSuperAdmin: user.email.toLowerCase() === (process.env.SUPER_ADMIN_EMAIL || '').toLowerCase()
                }
            }
        });
    } catch (error) {
        console.error('[ACTIVATE] Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
