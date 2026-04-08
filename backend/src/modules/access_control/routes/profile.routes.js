/**
 * =============================================================================
 * Profile Routes (Access Control Module)
 * =============================================================================
 * 
 * Self-service profile endpoints for all authenticated users.
 * Any logged-in user can view/update their own profile and change password.
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const UserFactory = require('../models/User');

// All profile routes require authentication
router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// GET /api/profile - Get current user's profile
// =============================================================================
router.get('/', async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const user = await User.findById(req.user._id).select('-password');

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Get activity stats
        const VendorFactory = require('../../vendors/models/Vendor');
        const AssessmentFactory = require('../../assessments/models/Assessment');

        let stats = {
            vendorsManaged: 0,
            assessmentsCompleted: 0,
            assessmentsInProgress: 0,
            totalAssessments: 0
        };

        try {
            const Vendor = VendorFactory(req.db);
            const Assessment = AssessmentFactory(req.db);

            // Count vendors where user is either businessOwner or internalOwner
            stats.vendorsManaged = await Vendor.countDocuments({
                $or: [
                    { businessOwnerId: req.user._id },
                    { internalOwner: req.user._id },
                    { assessorId: req.user._id }
                ]
            });

            // Count assessments initiated by or assigned to user
            stats.totalAssessments = await Assessment.countDocuments({
                $or: [
                    { initiatedBy: req.user._id },
                    { assignedTo: req.user._id },
                    { 'review.reviewerId': req.user._id }
                ]
            });

            stats.assessmentsCompleted = await Assessment.countDocuments({
                $or: [
                    { initiatedBy: req.user._id },
                    { assignedTo: req.user._id }
                ],
                status: { $in: ['Completed', 'Approved'] }
            });

            stats.assessmentsInProgress = await Assessment.countDocuments({
                $or: [
                    { initiatedBy: req.user._id },
                    { assignedTo: req.user._id }
                ],
                status: { $in: ['In Progress', 'Sent', 'Under Review', 'Pending Approval'] }
            });
        } catch (statsError) {
            console.warn('[Profile] Could not load stats:', statsError.message);
        }

        res.status(200).json({
            success: true,
            data: {
                user: user.toObject(),
                stats,
                tenant: req.tenant ? {
                    name: req.tenant.name,
                    slug: req.tenant.slug,
                    plan: req.tenant.subscription?.plan || 'Free'
                } : null
            }
        });
    } catch (error) {
        console.error('[Profile] Get Error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/profile - Update current user's profile (name, email)
// =============================================================================
router.put('/', async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const { name, email } = req.body;

        const updateData = {};
        if (name && name.trim()) updateData.name = name.trim();
        if (email && email.trim()) {
            const normalized = email.trim().toLowerCase();
            // Check if email already taken by another user
            const existing = await User.findOne({ email: normalized, _id: { $ne: req.user._id } });
            if (existing) {
                return res.status(400).json({ success: false, message: 'Email is already in use by another account' });
            }
            updateData.email = normalized;
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ success: false, message: 'No valid fields to update' });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updateData,
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            data: { user }
        });
    } catch (error) {
        console.error('[Profile] Update Error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/profile/password - Change password
// =============================================================================
router.put('/password', async (req, res) => {
    try {
        const User = UserFactory(req.db);
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Current password and new password are required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
        }

        // Get user with password
        const user = await User.findById(req.user._id).select('+password');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Verify current password
        const isMatch = await user.matchPassword(currentPassword);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect' });
        }

        // Update password (pre-save hook will hash it)
        user.password = newPassword;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Password changed successfully'
        });
    } catch (error) {
        console.error('[Profile] Password Change Error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
