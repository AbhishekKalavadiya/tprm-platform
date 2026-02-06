/**
 * =============================================================================
 * User Routes (Access Control Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

const UserFactory = require('../models/User');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

/**
 * GET /api/users - Get all users
 */
router.get('/', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const users = await User.find({}).select('-password').sort({ createdAt: -1 });
        res.status(200).json({
            success: true,
            count: users.length,
            data: { users }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/users/:id
 */
router.get('/:id', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        res.status(200).json({ success: true, data: { user } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/users - Create User (Admin)
 */
// POST
router.post('/', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const { name, email, password, role, features } = req.body;

        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) return res.status(400).json({ success: false, message: 'Email already exists' });

        const user = await User.create({
            name,
            email,
            password, // Password hashing handled by pre-save hook
            role,
            features: features || []
        });

        res.status(201).json({ success: true, data: { user: { id: user._id, name: user.name, email: user.email, role: user.role, features: user.features } } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/users/:id - Update User
 */
router.put('/:id', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const { name, email, role, isActive, features } = req.body;

        // Don't allow password update through this endpoint
        const updateData = {};
        if (name) updateData.name = name;
        if (email) updateData.email = email.toLowerCase();
        if (role) updateData.role = role;
        if (typeof isActive === 'boolean') updateData.isActive = isActive;
        if (features) updateData.features = features;

        const user = await User.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        res.json({ success: true, message: 'User updated', data: { user } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/users/:id - Delete User
 */
router.delete('/:id', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);

        // Prevent self-deletion
        if (req.params.id === req.user._id.toString()) {
            return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
        }

        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        res.json({ success: true, message: 'User deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/users/:id/toggle - Toggle User Active Status
 */
router.put('/:id/toggle', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);

        // Prevent self-deactivation
        if (req.params.id === req.user._id.toString()) {
            return res.status(400).json({ success: false, message: 'Cannot toggle your own account' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        user.isActive = !user.isActive;
        await user.save();

        res.json({
            success: true,
            message: `User ${user.isActive ? 'activated' : 'deactivated'}`,
            data: { user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive } }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// DELETE /api/users/cleanup/orphaned-vendors - Cleanup Orphaned Vendor Users
// =============================================================================
router.delete('/cleanup/orphaned-vendors', RequirePermission('users_manage'), async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const VendorFactory = require('../../vendors/models/Vendor');
        const Vendor = VendorFactory(req.db);

        // Find all vendor contacts (users linked to vendors)
        const vendorUsers = await User.find({ role: 'VendorContact' });

        // Get all valid vendor IDs
        const allVendorIds = (await Vendor.find({}).select('_id')).map(v => v._id.toString());

        // Find orphaned users (vendor contacts whose vendor no longer exists)
        const orphanedUsers = [];
        for (const user of vendorUsers) {
            if (user.vendorId && !allVendorIds.includes(user.vendorId.toString())) {
                orphanedUsers.push(user._id);
            }
        }

        // Delete orphaned users
        if (orphanedUsers.length > 0) {
            await User.deleteMany({ _id: { $in: orphanedUsers } });
        }

        res.json({
            success: true,
            message: `Deleted ${orphanedUsers.length} orphaned vendor users`,
            data: { deletedCount: orphanedUsers.length }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;

