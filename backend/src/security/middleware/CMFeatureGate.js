/**
 * =============================================================================
 * CM Feature Gate Middleware
 * =============================================================================
 *
 * Blocks access to Continuous Monitoring endpoints if the tenant
 * does not have the CM module enabled in their subscription.
 *
 * Must be used AFTER TenantResolver (needs req.tenant).
 */

const CMFeatureGate = (req, res, next) => {
    if (!req.tenant) {
        return res.status(400).json({
            success: false,
            message: 'Tenant context required'
        });
    }

    if (!req.tenant.modules?.cmEnabled) {
        return res.status(403).json({
            success: false,
            message: 'Continuous Monitoring is not enabled for your subscription. Contact your administrator to upgrade.'
        });
    }

    next();
};

module.exports = CMFeatureGate;
