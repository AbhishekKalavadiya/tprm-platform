/**
 * =============================================================================
 * Permission-based Authorization Middleware (TypeScript)
 * =============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import rolePermissions from '../config/rolePermissions';

/**
 * Middleware to authorize based on granular permissions (features).
 * Checks if the authenticated user has the required permission either via
 * explicit features array or via role default permissions.
 */
export const authorizePermission = (...permissions: string[]) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const user = req.user;
            if (!user) {
                res.status(401).json({ success: false, message: 'Not authenticated' });
                return;
            }

            // Gather user's effective permissions
            const rolePerms: string[] = rolePermissions[user.role as keyof typeof rolePermissions] || [];
            const userPerms: string[] = user.features || [];
            const effective = new Set([...rolePerms, ...userPerms]);
            const has = permissions.some(p => effective.has(p));

            if (!has) {
                res.status(403).json({
                    success: false,
                    message: `User lacks required permission(s): ${permissions.join(', ')}`
                });
                return;
            }

            next();
        } catch (err) {
            console.error('authorizePermission error:', err);
            res.status(500).json({ success: false, message: 'Server error in permission check' });
        }
    };
};
