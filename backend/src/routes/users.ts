/**
 * =============================================================================
 * User Management Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User';
import AuditLog from '../models/AuditLog';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';

const router = Router();

router.use(protect);

// =============================================================================
// GET /api/users
// =============================================================================
router.get('/', authorizePermission('users_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = {
            tenantId: req.tenantId,
            role: { $ne: 'Vendor' }
        };

        if (req.query.role) {
            query.role = req.query.role;
        }

        if (req.query.isActive !== undefined) {
            query.isActive = req.query.isActive === 'true';
        }
        // No default filter - show both active and inactive users

        if (req.query.search) {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } },
                { email: { $regex: req.query.search, $options: 'i' } }
            ];
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const users = await User.find(query)
            .select('-password')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await User.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                users,
                pagination: { page, limit, total, pages: Math.ceil(total / limit) }
            }
        });

    } catch (error: any) {
        console.error('Get users error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving users',
            error: error.message
        });
    }
});

// =============================================================================
// GET /api/users/:id
// =============================================================================
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
    try {
        const user = await User.findOne({
            _id: req.params.id,
            tenantId: req.tenantId
        }).select('-password');

        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        if (req.user!.role !== 'Administrator' &&
            req.user!.role !== 'Auditor' &&
            req.user!._id.toString() !== user._id.toString()) {
            res.status(403).json({ success: false, message: 'Not authorized to view this user' });
            return;
        }

        res.status(200).json({ success: true, data: { user } });

    } catch (error: any) {
        console.error('Get user error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving user', error: error.message });
    }
});

// =============================================================================
// POST /api/users
// =============================================================================
router.post('/',
    authorizePermission('users_manage'),
    [
        body('name').trim().notEmpty().withMessage('Name is required'),
        body('email').isEmail().withMessage('Please provide a valid email'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
        body('role').isIn(['Administrator', 'Risk Manager', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner'])
            .withMessage('Invalid role')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const { name, email, password, role, features } = req.body;

            if (req.user!.role === 'Risk Manager' && role === 'Administrator') {
                res.status(403).json({ success: false, message: 'Risk Managers cannot create Administrator users' });
                return;
            }

            const adminDomain = req.user!.email.split('@')[1];
            const newUserDomain = email.split('@')[1];

            if (adminDomain.toLowerCase() !== newUserDomain.toLowerCase()) {
                res.status(400).json({ success: false, message: `Domain mismatch. You can only add users from the domain: @${adminDomain}` });
                return;
            }

            const existingUser = await User.findOne({ email: email.toLowerCase() });
            if (existingUser) {
                res.status(400).json({ success: false, message: 'User with this email already exists' });
                return;
            }

            const user = await User.create({
                tenantId: req.tenantId,
                name,
                email: email.toLowerCase(),
                password,
                role,
                features: features || []
            });

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                userRole: req.user!.role,
                action: 'USER_CREATE',
                resourceType: 'User',
                resourceId: user._id,
                description: `Created new user: ${user.email} with role ${user.role}`,
                newState: { name, email, role, features },
                isSuccess: true
            });

            res.status(201).json({
                success: true,
                message: 'User created successfully',
                data: {
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        isActive: user.isActive,
                        createdAt: user.createdAt
                    }
                }
            });

        } catch (error: any) {
            console.error('Create user error:', error);
            res.status(500).json({ success: false, message: 'Error creating user', error: error.message });
        }
    }
);

// =============================================================================
// PUT /api/users/:id
// =============================================================================
router.put('/:id',
    authorizePermission('users_manage'),
    [
        body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
        body('email').optional().isEmail().withMessage('Please provide a valid email'),
        body('role').optional().isIn(['Administrator', 'Risk Manager', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner'])
            .withMessage('Invalid role')
    ],
    async (req: Request, res: Response): Promise<void> => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
                return;
            }

            const user = await User.findOne({ _id: req.params.id, tenantId: req.tenantId });

            if (!user) {
                res.status(404).json({ success: false, message: 'User not found' });
                return;
            }

            if (req.user!.role === 'Risk Manager' && user.role === 'Administrator') {
                res.status(403).json({ success: false, message: 'Risk Managers cannot modify Administrator users' });
                return;
            }

            const previousState = { name: user.name, email: user.email, role: user.role, isActive: user.isActive };

            const { name, email, role, isActive, features } = req.body;

            if (name) user.name = name;
            if (email) user.email = email.toLowerCase();
            if (role) user.role = role;
            if (isActive !== undefined) user.isActive = isActive;
            if (features) user.features = features;

            await user.save();

            await AuditLog.log({
                tenantId: req.tenantId!,
                userId: req.user!._id,
                userEmail: req.user!.email,
                userRole: req.user!.role,
                action: 'USER_UPDATE',
                resourceType: 'User',
                resourceId: user._id,
                description: `Updated user: ${user.email}`,
                previousState,
                newState: { name: user.name, email: user.email, role: user.role, isActive: user.isActive, features: user.features },
                isSuccess: true
            });

            res.status(200).json({
                success: true,
                message: 'User updated successfully',
                data: {
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        isActive: user.isActive,
                        updatedAt: user.updatedAt
                    }
                }
            });

        } catch (error: any) {
            console.error('Update user error:', error);
            res.status(500).json({ success: false, message: 'Error updating user', error: error.message });
        }
    }
);

// =============================================================================
// DELETE /api/users/:id
// =============================================================================
router.delete('/:id', authorizePermission('users_manage'), async (req: Request, res: Response): Promise<void> => {
    try {
        const user = await User.findOne({ _id: req.params.id, tenantId: req.tenantId });

        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        if (user._id.toString() === req.user!._id.toString()) {
            res.status(400).json({ success: false, message: 'Cannot delete your own account' });
            return;
        }

        if (req.user!.role === 'Risk Manager' && user.role === 'Administrator') {
            res.status(403).json({ success: false, message: 'Risk Managers cannot delete Administrator users' });
            return;
        }

        user.isActive = false;
        user.email = `deleted_${Date.now()}_${user.email}`;
        await user.save();

        await AuditLog.log({
            tenantId: req.tenantId!,
            userId: req.user!._id,
            userEmail: req.user!.email,
            userRole: req.user!.role,
            action: 'USER_DELETE',
            resourceType: 'User',
            resourceId: user._id,
            description: `Deactivated user: ${user.email}`,
            isSuccess: true
        });

        res.status(200).json({ success: true, message: 'User deactivated successfully' });

    } catch (error: any) {
        console.error('Delete user error:', error);
        res.status(500).json({ success: false, message: 'Error deleting user', error: error.message });
    }
});

export default router;
