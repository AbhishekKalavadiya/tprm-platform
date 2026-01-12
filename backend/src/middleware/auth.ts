/**
 * =============================================================================
 * Authentication Middleware (TypeScript)
 * =============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User, { IUser } from '../models/User';
import mongoose from 'mongoose';

// Extend Express Request to include user and tenantId
declare global {
    namespace Express {
        interface Request {
            user?: IUser;
            tenantId?: mongoose.Types.ObjectId;
            isVendorUser?: boolean;
        }
    }
}

interface JwtPayload {
    id: string;
    tenantId: string;
    role: string;
}

/**
 * Protect route - Verify JWT token and attach user to request
 */
export const protect = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        let token: string | undefined;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            res.status(401).json({
                success: false,
                message: 'Not authorized to access this route. Please login.'
            });
            return;
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as JwtPayload;

            const user = await User.findById(decoded.id).select('-password');

            if (!user) {
                res.status(401).json({
                    success: false,
                    message: 'User no longer exists'
                });
                return;
            }

            // Debug log
            // console.log('Auth User:', user.name, user.role, user.vendorId);

            if (!user.isActive) {
                res.status(401).json({
                    success: false,
                    message: 'User account has been deactivated'
                });
                return;
            }

            req.user = user;
            req.tenantId = new mongoose.Types.ObjectId(decoded.tenantId);

            next();
        } catch (err) {
            res.status(401).json({
                success: false,
                message: 'Token is invalid or has expired'
            });
            return;
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error in authentication'
        });
    }
};

/**
 * Authorize by role - Check if user has required role(s)
 */
export const authorize = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user || !roles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                message: `User role '${req.user?.role}' is not authorized to access this route`
            });
            return;
        }
        next();
    };
};

/**
 * Optional auth - Attach user if token exists, but don't require it
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        let token: string | undefined;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as JwtPayload;
                const user = await User.findById(decoded.id).select('-password');
                req.user = user || undefined;
                req.tenantId = new mongoose.Types.ObjectId(decoded.tenantId);
            } catch (err) {
                req.user = undefined;
            }
        }

        next();
    } catch (error) {
        next();
    }
};

/**
 * Check if user is a vendor
 */
export const isVendor = (req: Request, res: Response, next: NextFunction): void => {
    if (req.user?.role === 'Vendor') {
        req.isVendorUser = true;
    }
    next();
};
