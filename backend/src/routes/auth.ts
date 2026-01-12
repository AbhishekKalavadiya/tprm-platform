/**
 * =============================================================================
 * Authentication Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { body, validationResult } from 'express-validator';
import User from '../models/User';
import Tenant from '../models/Tenant';
import AuditLog from '../models/AuditLog';
import { protect } from '../middleware/auth';

const router = Router();

// =============================================================================
// POST /api/auth/register
// =============================================================================
router.post('/register', [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('companyName').optional().trim()
], async (req: Request, res: Response): Promise<void> => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
            return;
        }

        const { name, email, password, companyName, role } = req.body;

        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            res.status(400).json({
                success: false,
                message: 'User with this email already exists'
            });
            return;
        }

        let tenant;
        if (companyName) {
            tenant = await Tenant.findOne({
                name: { $regex: new RegExp(`^${companyName}$`, 'i') }
            });

            if (!tenant) {
                tenant = await Tenant.create({
                    name: companyName,
                    contactEmail: email
                });
            }
        } else {
            tenant = await Tenant.create({
                name: `${name}'s Organization`,
                contactEmail: email
            });
        }

        const existingTenantUsers = await User.countDocuments({ tenantId: tenant._id });
        const userRole = existingTenantUsers === 0 ? 'Administrator' : (role || 'Collaborator');

        const user = await User.create({
            tenantId: tenant._id,
            name,
            email: email.toLowerCase(),
            password,
            role: userRole
        });

        const token = user.getSignedJwtToken();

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

        res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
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

    } catch (error: any) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Error during registration',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/auth/login
// =============================================================================
router.post('/login', [
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').notEmpty().withMessage('Password is required')
], async (req: Request, res: Response): Promise<void> => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
            return;
        }

        const { email, password } = req.body;

        const user = await User.findOne({ email: email.toLowerCase() })
            .select('+password')
            .populate('tenantId', 'name');

        if (!user) {
            await AuditLog.log({
                tenantId: '000000000000000000000000' as any,
                action: 'LOGIN_FAILED',
                resourceType: 'User',
                description: `Failed login attempt for: ${email}`,
                isSuccess: false,
                errorMessage: 'User not found'
            });

            res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
            return;
        }

        if (!user.isActive) {
            res.status(401).json({
                success: false,
                message: 'Your account has been deactivated. Please contact support.'
            });
            return;
        }

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            await AuditLog.log({
                tenantId: (user.tenantId as any)._id || user.tenantId,
                userId: user._id,
                userEmail: user.email,
                action: 'LOGIN_FAILED',
                resourceType: 'User',
                resourceId: user._id,
                description: `Failed login attempt - incorrect password`,
                isSuccess: false,
                errorMessage: 'Incorrect password'
            });

            res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
            return;
        }

        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });

        const token = user.getSignedJwtToken();

        await AuditLog.log({
            tenantId: (user.tenantId as any)._id || user.tenantId,
            userId: user._id,
            userEmail: user.email,
            userRole: user.role,
            action: 'LOGIN',
            resourceType: 'User',
            resourceId: user._id,
            description: `User logged in successfully`,
            isSuccess: true
        });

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
                    tenantId: (user.tenantId as any)._id || user.tenantId,
                    tenantName: (user.tenantId as any).name || 'Unknown',
                    lastLogin: user.lastLogin
                },
                token
            }
        });

    } catch (error: any) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Error during login',
            error: error.message
        });
    }
});

// =============================================================================
// GET /api/auth/me
// =============================================================================
router.get('/me', protect, async (req: Request, res: Response): Promise<void> => {
    try {
        const user = await User.findById(req.user!._id)
            .populate('tenantId', 'name industry')
            .populate('vendorId', 'name');

        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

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

    } catch (error: any) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving profile',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/auth/logout
// =============================================================================
router.post('/logout', protect, async (req: Request, res: Response): Promise<void> => {
    try {
        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            userRole: req.user!.role,
            action: 'LOGOUT',
            resourceType: 'User',
            resourceId: req.user!._id,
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
// POST /api/auth/forgot-password
// =============================================================================
router.post('/forgot-password', async (req: Request, res: Response): Promise<void> => {
    try {
        const user = await User.findOne({ email: req.body.email.toLowerCase() });

        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        const resetToken = crypto.randomBytes(20).toString('hex');

        user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        user.resetPasswordExpire = new Date(Date.now() + 10 * 60 * 1000);

        await user.save({ validateBeforeSave: false });

        res.status(200).json({
            success: true,
            data: resetToken
        });
    } catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// =============================================================================
// PUT /api/auth/reset-password/:resettoken
// =============================================================================
router.put('/reset-password/:resettoken', async (req: Request, res: Response): Promise<void> => {
    try {
        const resetPasswordToken = crypto.createHash('sha256').update(req.params.resettoken as string).digest('hex');

        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() }
        });

        if (!user) {
            res.status(400).json({ success: false, message: 'Invalid or expired token' });
            return;
        }

        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        user.isActive = true;

        await user.save();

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

        const token = user.getSignedJwtToken();

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    features: user.features,
                    tenantId: user.tenantId
                },
                token
            }
        });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
