/**
 * =============================================================================
 * Authentication Routes
 * =============================================================================
 * 
 * Handles user registration, login, and profile retrieval.
 * 
 * Routes:
 * POST /api/auth/register - Register new user
 * POST /api/auth/login    - Login and get JWT token
 * GET  /api/auth/me       - Get current user profile
 * POST /api/auth/logout   - Logout (client-side token removal)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const { User, Tenant, AuditLog } = require('../models');
const { protect } = require('../middleware/auth');

// =============================================================================
// POST /api/auth/register - Register a new user
// =============================================================================
router.post('/register', [
    // Validation rules
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('companyName').optional().trim()
], async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, password, companyName, role } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User with this email already exists'
            });
        }

        // Create or find tenant
        let tenant;
        if (companyName) {
            // Check if tenant exists
            tenant = await Tenant.findOne({
                name: { $regex: new RegExp(`^${companyName}$`, 'i') }
            });

            if (!tenant) {
                // Create new tenant
                tenant = await Tenant.create({
                    name: companyName,
                    contactEmail: email
                });
            }
        } else {
            // Create default tenant for the user
            tenant = await Tenant.create({
                name: `${name}'s Organization`,
                contactEmail: email
            });
        }

        // Create user
        // First user for a new tenant becomes Administrator
        const existingTenantUsers = await User.countDocuments({ tenantId: tenant._id });
        const userRole = existingTenantUsers === 0 ? 'Administrator' : (role || 'Collaborator');

        const user = await User.create({
            tenantId: tenant._id,
            name,
            email: email.toLowerCase(),
            password,
            role: userRole
        });

        // Generate JWT token
        const token = user.getSignedJwtToken();

        // Log the registration
        await AuditLog.log({
            tenantId: tenant._id,
            userId: user._id,
            userEmail: user.email,
            userRole: user.role,
            action: 'USER_CREATE',
            resourceType: 'User',
            resourceId: user._id,
            description: `New user registered: ${user.email}`,
            isSuccess: true
        });

        // Send response (exclude password)
        res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    email: user.email,
                    role: user.role,
                    features: user.features,
                    tenantId: user.tenantId
                },
                tenant: {
                    id: tenant._id,
                    name: tenant.name
                },
                token
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Error during registration',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/auth/login - Login user
// =============================================================================
router.post('/login', [
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { email, password } = req.body;

        // Find user by email and include password for comparison
        const user = await User.findOne({ email: email.toLowerCase() })
            .select('+password')
            .populate('tenantId', 'name');

        // Check if user exists
        if (!user) {
            // Log failed attempt
            await AuditLog.log({
                tenantId: '000000000000000000000000',
                action: 'LOGIN_FAILED',
                resourceType: 'User',
                description: `Failed login attempt for: ${email}`,
                isSuccess: false,
                errorMessage: 'User not found'
            });

            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Check if user is active
        if (!user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Your account has been deactivated. Please contact support.'
            });
        }

        // Verify password
        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            // Log failed attempt
            await AuditLog.log({
                tenantId: user.tenantId._id || user.tenantId,
                userId: user._id,
                userEmail: user.email,
                action: 'LOGIN_FAILED',
                resourceType: 'User',
                resourceId: user._id,
                description: `Failed login attempt - incorrect password`,
                isSuccess: false,
                errorMessage: 'Incorrect password'
            });

            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Update last login timestamp
        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });

        // Generate JWT token
        const token = user.getSignedJwtToken();

        // Log successful login
        await AuditLog.log({
            tenantId: user.tenantId._id || user.tenantId,
            userId: user._id,
            userEmail: user.email,
            userRole: user.role,
            action: 'LOGIN',
            resourceType: 'User',
            resourceId: user._id,
            description: `User logged in successfully`,
            isSuccess: true
        });

        // Send response
        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    features: user.features,
                    tenantId: user.tenantId._id || user.tenantId,
                    tenantName: user.tenantId.name || 'Unknown',
                    lastLogin: user.lastLogin
                },
                token
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Error during login',
            error: error.message
        });
    }
});

// =============================================================================
// GET /api/auth/me - Get current logged-in user
// =============================================================================
router.get('/me', protect, async (req, res) => {
    try {
        // User is already attached to req by protect middleware
        const user = await User.findById(req.user.id)
            .populate('tenantId', 'name industry')
            .populate('vendorId', 'name');

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    features: user.features,
                    isActive: user.isActive,
                    lastLogin: user.lastLogin,
                    createdAt: user.createdAt
                },
                tenant: user.tenantId,
                vendor: user.vendorId
            }
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving profile',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/auth/logout - Logout (for audit logging)
// =============================================================================
router.post('/logout', protect, async (req, res) => {
    try {
        // Log the logout
        await AuditLog.log({
            tenantId: req.tenantId,
            userId: req.user._id,
            userEmail: req.user.email,
            userRole: req.user.role,
            action: 'LOGOUT',
            resourceType: 'User',
            resourceId: req.user._id,
            description: 'User logged out',
            isSuccess: true
        });

        res.status(200).json({
            success: true,
            message: 'Logged out successfully'
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error during logout'
        });
    }
});

// =============================================================================
// POST /api/auth/forgot-password - Generate reset token
// =============================================================================
router.post('/forgot-password', async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email.toLowerCase() });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Generate token
        const resetToken = crypto.randomBytes(20).toString('hex');

        // Hash and set to resetPasswordToken field
        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        // Set expire to 10 minutes
        user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

        await user.save({ validateBeforeSave: false });

        // In a real app, send email here. 
        // For risk engine flow, we use the token directly.

        res.status(200).json({
            success: true,
            data: resetToken
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// =============================================================================
// PUT /api/auth/reset-password/:resettoken - Set new password
// =============================================================================
router.put('/reset-password/:resettoken', async (req, res) => {
    try {
        // Get hashed token
        const resetPasswordToken = crypto.createHash('sha256').update(req.params.resettoken).digest('hex');

        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ success: false, message: 'Invalid or expired token' });
        }

        // Set new password
        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        user.isActive = true; // Activate user if it was provisional

        await user.save();

        // Log the action
        await AuditLog.log({
            tenantId: user.tenantId,
            userId: user._id,
            userEmail: user.email,
            userRole: user.role,
            action: 'PASSWORD_RESET',
            resourceType: 'User',
            resourceId: user._id,
            description: 'User reset password successfully',
            isSuccess: true
        });

        // Send new token for immediate login
        const token = user.getSignedJwtToken();

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    features: user.features,
                    tenantId: user.tenantId
                },
                token
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
