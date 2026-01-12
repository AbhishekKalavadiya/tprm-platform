/**
 * =============================================================================
 * User Management Routes
 * =============================================================================
 * 
 * CRUD operations for managing users within a tenant.
 * Only Administrators can manage users.
 * 
 * Routes:
 * GET    /api/users          - Get all users (Admin only)
 * GET    /api/users/:id      - Get single user
 * POST   /api/users          - Create new user (Admin only)
 * PUT    /api/users/:id      - Update user (Admin only)
 * DELETE /api/users/:id      - Delete user (Admin only)
 * POST   /api/users/invite   - Invite user via email (Admin only)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { User, AuditLog } = require('../models');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');

// All routes require authentication
router.use(protect);

// =============================================================================
// GET /api/users - Get all users for the tenant
// =============================================================================
router.get('/', authorizePermission('users_manage'), async (req, res) => {
    try {
        // Build query with filters
        const query = {
            tenantId: req.tenantId,
            role: { $ne: 'Vendor' } // Exclude vendors from user management list
        };

        // Filter by role if specified
        if (req.query.role) {
            query.role = req.query.role;
        }

        // Filter by active status
        if (req.query.isActive !== undefined) {
            query.isActive = req.query.isActive === 'true';
        }
        // No else clause - show all users by default (both active and inactive)

        // Search by name or email
        if (req.query.search) {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } },
                { email: { $regex: req.query.search, $options: 'i' } }
            ];
        }

        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        // Execute query
        const users = await User.find(query)
            .select('-password')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        // Get total count for pagination
        const total = await User.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                users,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving users',
            error: error.message
        });
    }
});

// =============================================================================
// GET /api/users/:id - Get single user
// =============================================================================
router.get('/:id', async (req, res) => {
    try {
        const user = await User.findOne({
            _id: req.params.id,
            tenantId: req.tenantId
        }).select('-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Non-admins can only view their own profile
        if (req.user.role !== 'Administrator' &&
            req.user.role !== 'Auditor' &&
            req.user._id.toString() !== user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to view this user'
            });
        }

        res.status(200).json({
            success: true,
            data: { user }
        });

    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving user',
            error: error.message
        });
    }
});

// =============================================================================
// POST /api/users - Create new user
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
    async (req, res) => {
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

            const { name, email, password, role, features } = req.body;

            // Risk Managers cannot create Administrator users
            if (req.user.role === 'Risk Manager' && role === 'Administrator') {
                return res.status(403).json({
                    success: false,
                    message: 'Risk Managers cannot create Administrator users'
                });
            }

            // DOMAIN VALIDATION: Strict check against Admin's domain
            const adminDomain = req.user.email.split('@')[1];
            const newUserDomain = email.split('@')[1];

            if (adminDomain.toLowerCase() !== newUserDomain.toLowerCase()) {
                return res.status(400).json({
                    success: false,
                    message: `Domain mismatch. You can only add users from the domain: @${adminDomain}`
                });
            }

            // Check if user already exists
            const existingUser = await User.findOne({ email: email.toLowerCase() });
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    message: 'User with this email already exists'
                });
            }

            // Create user
            const user = await User.create({
                tenantId: req.tenantId,
                name,
                email: email.toLowerCase(),
                password,
                role,
                features: features || []
            });

            // Log the action
            await AuditLog.log({
                tenantId: req.tenantId,
                userId: req.user._id,
                userEmail: req.user.email,
                userRole: req.user.role,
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

        } catch (error) {
            console.error('Create user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating user',
                error: error.message
            });
        }
    }
);

// =============================================================================
// PUT /api/users/:id - Update user
// =============================================================================
router.put('/:id',
    authorizePermission('users_manage'),
    [
        body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
        body('email').optional().isEmail().withMessage('Please provide a valid email'),
        body('role').optional().isIn(['Administrator', 'Risk Manager', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner'])
            .withMessage('Invalid role')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            // Find user
            const user = await User.findOne({
                _id: req.params.id,
                tenantId: req.tenantId
            });

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Risk Managers cannot edit Administrator users
            if (req.user.role === 'Risk Manager' && user.role === 'Administrator') {
                return res.status(403).json({
                    success: false,
                    message: 'Risk Managers cannot modify Administrator users'
                });
            }

            // Store previous state for audit
            const previousState = {
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            };

            // Update allowed fields
            const { name, email, role, isActive, features } = req.body;

            if (name) user.name = name;
            if (email) user.email = email.toLowerCase();
            if (role) user.role = role;
            if (isActive !== undefined) user.isActive = isActive;
            if (features) user.features = features;

            await user.save();

            // Log the action
            await AuditLog.log({
                tenantId: req.tenantId,
                userId: req.user._id,
                userEmail: req.user.email,
                userRole: req.user.role,
                action: 'USER_UPDATE',
                resourceType: 'User',
                resourceId: user._id,
                description: `Updated user: ${user.email}`,
                previousState,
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

        } catch (error) {
            console.error('Update user error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating user',
                error: error.message
            });
        }
    }
);

// =============================================================================
// DELETE /api/users/:id - Delete user (soft delete - deactivate)
// =============================================================================
router.delete('/:id', authorizePermission('users_manage'), async (req, res) => {
    try {
        const user = await User.findOne({
            _id: req.params.id,
            tenantId: req.tenantId
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Prevent self-deletion
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete your own account'
            });
        }

        // Risk Managers cannot delete Administrator users
        if (req.user.role === 'Risk Manager' && user.role === 'Administrator') {
            return res.status(403).json({
                success: false,
                message: 'Risk Managers cannot delete Administrator users'
            });
        }

        // Soft delete - deactivate and rename email to release it
        user.isActive = false;
        user.email = `deleted_${Date.now()}_${user.email}`; // Free up the email
        await user.save();

        // Log the action
        await AuditLog.log({
            tenantId: req.tenantId,
            userId: req.user._id,
            userEmail: req.user.email,
            userRole: req.user.role,
            action: 'USER_DELETE',
            resourceType: 'User',
            resourceId: user._id,
            description: `Deactivated user: ${user.email}`,
            isSuccess: true
        });

        res.status(200).json({
            success: true,
            message: 'User deactivated successfully'
        });

    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting user',
            error: error.message
        });
    }
});

module.exports = router;
