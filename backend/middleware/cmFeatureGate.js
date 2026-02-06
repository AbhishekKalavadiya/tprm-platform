/**
 * =============================================================================
 * CM Feature Gate Middleware
 * =============================================================================
 * Blocks access to CM routes if CM is not enabled for the tenant.
 * Applied to all /api/cm/* routes.
 */

const asyncHandler = require('express-async-handler');

/**
 * Middleware to check if CM is enabled for the current tenant
 */
const cmFeatureGate = asyncHandler(async (req, res, next) => {
    // Get tenant from request (set by auth middleware)
    const tenant = req.tenant;

    if (!tenant) {
        return res.status(401).json({
            success: false,
            message: 'Tenant context not found. Please authenticate.'
        });
    }

    // Bypass for Admins (Super Admin/System Admin)
    const adminRoles = ['super_admin', 'admin', 'administrator', 'system_admin'];
    if (req.user && req.user.role && adminRoles.includes(req.user.role.toLowerCase())) {
        req.cmTier = tenant.modules?.cmTier || 'enterprise'; // Default to enterprise for admins
        return next();
    }

    // Check if CM is enabled
    const cmEnabled = tenant.modules?.cmEnabled || false;

    if (!cmEnabled) {
        return res.status(403).json({
            success: false,
            message: 'Continuous Monitoring is not enabled for your organization. Please contact support to enable CM.',
            feature: 'CM',
            enabled: false
        });
    }

    // CM is enabled, add tier to request for downstream use
    req.cmTier = tenant.modules?.cmTier || 'starter';

    next();
});

module.exports = cmFeatureGate;
