// backend/middleware/authorizePermission.js
/**
 * Middleware to authorize based on granular permissions (features).
 * Checks if the authenticated user has the required permission either via
 * explicit features array or via role default permissions defined in AuthContext.
 */
// const { User } = require('../models'); // Removed unused import avoiding broken index.js
const rolePermissions = require('../config/rolePermissions');

const authorizePermission = (...permissions) => {
    return async (req, res, next) => {
        try {
            const user = req.user; // set by protect middleware
            if (!user) {
                return res.status(401).json({ success: false, message: 'Not authenticated' });
            }
            // Gather user's effective permissions
            const rolePerms = rolePermissions[user.role] || [];
            const userPerms = user.features || [];
            const effective = new Set([...rolePerms, ...userPerms]);
            const has = permissions.some(p => effective.has(p));
            if (!has) {
                return res.status(403).json({
                    success: false,
                    message: `User lacks required permission(s): ${permissions.join(', ')}`
                });
            }
            next();
        } catch (err) {
            console.error('authorizePermission error:', err);
            res.status(500).json({ success: false, message: 'Server error in permission check' });
        }
    };
};

module.exports = { authorizePermission };
