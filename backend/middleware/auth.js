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
const { User } = require('../models');

/**
 * Protect route - Verify JWT token and attach user to request
 * This middleware must be applied to any route that requires authentication
 */
const protect = async (req, res, next) => {
    try {
        let token;

        // Check for token in Authorization header
        // Expected format: "Bearer <token>"
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            // Extract token from "Bearer <token>"
            token = req.headers.authorization.split(' ')[1];
        }

        // If no token found, return unauthorized error
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized to access this route. Please login.'
            });
        }

        try {
            // Verify the token using our secret key
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Find user by ID from token payload and attach to request
            // We exclude password from the result
            req.user = await User.findById(decoded.id).select('-password');

            // If user not found (deleted after token issued)
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'User no longer exists'
                });
            }

            // Check if user is active
            if (!req.user.isActive) {
                return res.status(401).json({
                    success: false,
                    message: 'User account has been deactivated'
                });
            }

            // Attach tenant ID from token for easy access
            req.tenantId = decoded.tenantId;

            next();
        } catch (err) {
            // Token verification failed (expired, tampered, etc.)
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
        // Check if user's role is in the allowed roles list
        if (!roles.includes(req.user.role)) {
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
