/**
 * =============================================================================
 * CM Tier Gate Middleware
 * =============================================================================
 * Enforces limits based on the tenant's CM tier (Starter, Growth, Enterprise).
 */

const asyncHandler = require('express-async-handler');
const cmConfig = require('../config/cmConfig');

/**
 * Middleware to check if tenant has reached their vendor limit
 */
const checkVendorLimit = asyncHandler(async (req, res, next) => {
    const tenant = req.tenant;

    // Default to 'starter' if not specified
    const currentTier = (req.cmTier || tenant.modules?.cmTier || 'starter').toLowerCase();

    // Get limit from config
    const limit = cmConfig.vendorLimits[currentTier];

    // If limit is undefined (invalid tier), fallback to starter limit
    const effectiveLimit = limit !== undefined ? limit : cmConfig.vendorLimits.starter;

    // If unlimited, proceed
    if (effectiveLimit === Infinity) {
        return next();
    }

    // Check current count
    const conn = req.tenantDb;
    const CMVendor = conn.model('CMVendor', require('../models/CMVendor'));

    const currentCount = await CMVendor.countDocuments({
        monitoringStatus: { $ne: 'archived' }
    });

    if (currentCount >= effectiveLimit) {
        return res.status(403).json({
            success: false,
            message: `Vendor limit reached for ${currentTier} tier. Upgrade to add more vendors.`,
            tier: currentTier,
            limit: effectiveLimit,
            currentUsage: currentCount,
            upgradeRequired: true
        });
    }

    next();
});

module.exports = {
    checkVendorLimit
};
