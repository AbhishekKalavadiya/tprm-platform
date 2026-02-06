/**
 * =============================================================================
 * Auth Routes (Access Control Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const Joi = require('joi');
const AuthService = require('../services/auth.service');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const validateRequest = require('../../../security/middleware/ValidationMiddleware');

// =============================================================================
// Validation Schemas
// =============================================================================

const registerSchema = Joi.object({
    name: Joi.string().required().trim(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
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
 * Register new Tenant & User
 */
router.post('/register', validateRequest(registerSchema), async (req, res) => {
    try {
        const result = await AuthService.register(req.body);
        res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: result
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * Login
 * NOTE: We check for x-tenant-id to optimize, but it is not strictly required strictly for login (global search fallback).
 */
router.post('/login', validateRequest(loginSchema), async (req, res) => {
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
                tenant: req.tenant
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
