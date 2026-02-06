/**
 * =============================================================================
 * Super Admin Middleware
 * =============================================================================
 * Restricts access to Super Admin users only.
 * Configured via SUPER_ADMIN_EMAIL environment variable.
 */

const superAdmin = (req, res, next) => {
    // User must be authenticated first (use protect middleware before this)
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Not authorized'
        });
    }

    const adminEmail = process.env.SUPER_ADMIN_EMAIL;

    // Safety check for configuration
    if (!adminEmail) {
        console.error('CRITICAL: SUPER_ADMIN_EMAIL not configured in environment');
        return res.status(500).json({
            success: false,
            message: 'Server configuration error: Admin not configured'
        });
    }

    // Check email match (case-insensitive)
    if (req.user.email.toLowerCase() !== adminEmail.toLowerCase()) {
        return res.status(403).json({
            success: false,
            message: 'Access denied: Super Admin privileges required'
        });
    }

    next();
};

module.exports = { superAdmin };
