/**
 * =============================================================================
 * Authentication Middleware
 * =============================================================================
 * 
 * Handles JWT token verification and role-based access control.
 * 
 * Usage:
 * - protect: Ensures user is authenticated
 * - authorize('Admin', 'Risk Manager'): Ensures user has required role
 * =============================================================================
 */

const jwt = require('jsonwebtoken');

/**
 * Protect route - Verify JWT token and attach user to request
 * This middleware must be applied to any route that requires authentication
 */
const protect = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            console.log('Auth Failed: No token provided');
            return res.status(401).json({
                success: false,
                message: 'Not authorized to access this route. Please login.'
            });
        }

        try {
            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.tenantId = decoded.tenantId;

            // Attach tenant DB connection
            const { attachTenantDb } = require('./tenantDb');
            await attachTenantDb(req, res, async () => {
                try {
                    // Get User model for this tenant
                    const { getTenantModels } = require('../utils/modelHelper');
                    const { User } = getTenantModels(req);

                    req.user = await User.findById(decoded.id).select('-password');

                    if (!req.user) {
                        console.log('Auth Failed: User not found in DB', decoded.id);
                        return res.status(401).json({
                            success: false,
                            message: 'User no longer exists'
                        });
                    }

                    if (!req.user.isActive) {
                        console.log('Auth Failed: User is inactive', req.user.email);
                        return res.status(401).json({
                            success: false,
                            message: 'User account has been deactivated'
                        });
                    }

                    next();
                } catch (err) {
                    console.error('User fetch error:', err);
                    return res.status(500).json({
                        success: false,
                        message: 'Error fetching user profile'
                    });
                }
            });
        } catch (err) {
            console.log('Auth Failed: Token verification failed', err.message);
            return res.status(401).json({
                success: false,
                message: 'Token is invalid or has expired'
            });
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error in authentication'
        });
    }
};

/**
 * Authorize by role - Check if user has required role(s)
 * Must be used AFTER the protect middleware
 * 
 * @param  {...string} roles - Allowed roles for this route
 * @returns {function} - Express middleware function
 * 
 * Usage example:
 * router.get('/admin-only', protect, authorize('Administrator'), controller)
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        // Normalize roles to lowercase for comparison
        const allowedRoles = roles.map(r => r.toLowerCase());
        const userRole = req.user.role ? req.user.role.toLowerCase() : '';

        console.log(`[Auth] Checking role for user ${req.user.email}: Role='${req.user.role}' (normalized='${userRole}'), Allowed=${JSON.stringify(allowedRoles)}`);

        // Check if user's role is in the allowed roles list
        if (!allowedRoles.includes(userRole)) {
            console.log(`[Auth] Access Denied: User role '${req.user.role}' not in ${JSON.stringify(roles)}`);
            return res.status(403).json({
                success: false,
                message: `User role '${req.user.role}' is not authorized to access this route`
            });
        }
        next();
    };
};

/**
 * Optional auth - Attach user if token exists, but don't require it
 * Useful for routes that show different data to logged-in users
 */
const optionalAuth = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                req.user = await User.findById(decoded.id).select('-password');
                req.tenantId = decoded.tenantId;
            } catch (err) {
                // Token invalid, but we don't error - just continue without user
                req.user = null;
            }
        }

        next();
    } catch (error) {
        next();
    }
};

/**
 * Check if user is a vendor
 * Used to restrict vendors to only their own data
 */
const isVendor = (req, res, next) => {
    if (req.user.role === 'Vendor') {
        req.isVendorUser = true;
    }
    next();
};

module.exports = {
    protect,
    authorize,
    optionalAuth,
    isVendor
};
