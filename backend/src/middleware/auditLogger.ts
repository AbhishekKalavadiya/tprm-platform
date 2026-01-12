/**
 * =============================================================================
 * Audit Logger Middleware (TypeScript)
 * =============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import AuditLog, { AuditAction, ResourceType } from '../models/AuditLog';

// Extend Response type
interface AuditResponse extends Response {
    jsonBody?: any;
}

/**
 * Map HTTP methods and paths to action types
 */
const getActionType = (method: string, path: string): AuditAction => {
    // Authentication actions
    if (path.includes('/auth/login')) return 'LOGIN';
    if (path.includes('/auth/register')) return 'USER_CREATE';
    if (path.includes('/auth/logout')) return 'LOGOUT';

    // User actions
    if (path.includes('/users')) {
        if (method === 'POST') return 'USER_CREATE';
        if (method === 'PUT' || method === 'PATCH') return 'USER_UPDATE';
        if (method === 'DELETE') return 'USER_DELETE';
    }

    // Vendor actions
    if (path.includes('/vendors')) {
        if (method === 'POST') return 'VENDOR_CREATE';
        if (method === 'PUT' || method === 'PATCH') return 'VENDOR_UPDATE';
        if (method === 'DELETE') return 'VENDOR_DELETE';
    }

    // Questionnaire actions
    if (path.includes('/questionnaires')) {
        if (method === 'POST') return 'QUESTIONNAIRE_CREATE';
        if (method === 'PUT' || method === 'PATCH') return 'QUESTIONNAIRE_UPDATE';
        if (method === 'DELETE') return 'QUESTIONNAIRE_DELETE';
    }

    // Assessment actions
    if (path.includes('/assessments')) {
        if (path.includes('/submit')) return 'ASSESSMENT_SUBMIT';
        if (path.includes('/approve')) return 'ASSESSMENT_APPROVE';
        if (path.includes('/reject')) return 'ASSESSMENT_REJECT';
        if (path.includes('/send')) return 'ASSESSMENT_SEND';
        if (method === 'POST') return 'ASSESSMENT_CREATE';
        if (method === 'PUT' || method === 'PATCH') return 'ASSESSMENT_UPDATE';
    }

    // Document actions
    if (path.includes('/documents') || path.includes('/upload')) {
        if (method === 'POST') return 'DOCUMENT_UPLOAD';
        if (method === 'DELETE') return 'DOCUMENT_DELETE';
    }

    return 'OTHER';
};

/**
 * Extract resource type from path
 */
const getResourceType = (path: string): ResourceType => {
    if (path.includes('/users')) return 'User';
    if (path.includes('/vendors')) return 'Vendor';
    if (path.includes('/questionnaires')) return 'Questionnaire';
    if (path.includes('/assessments')) return 'Assessment';
    if (path.includes('/documents')) return 'Document';
    if (path.includes('/tenants')) return 'Tenant';
    return 'System';
};

/**
 * Audit Logger Middleware
 */
export const auditLogger = (req: Request, res: AuditResponse, next: NextFunction): void => {
    // Skip logging for health check and static files
    if (req.path === '/api/health' ||
        req.path.startsWith('/uploads') ||
        req.method === 'OPTIONS') {
        next();
        return;
    }

    const startTime = Date.now();
    const originalJson = res.json.bind(res);

    res.json = (body: any) => {
        res.jsonBody = body;
        return originalJson(body);
    };

    res.on('finish', async () => {
        try {
            if (req.method === 'GET' &&
                !req.path.includes('/auth/') &&
                !req.path.includes('/export')) {
                return;
            }

            const userId = req.user?._id || undefined;
            const userEmail = req.user?.email || undefined;
            const userRole = req.user?.role || undefined;
            const tenantId = req.tenantId || req.user?.tenantId || undefined;

            if (!tenantId && !req.path.includes('/auth/')) {
                return;
            }

            const action = getActionType(req.method, req.path);
            const resourceType = getResourceType(req.path);
            const isSuccess = res.statusCode >= 200 && res.statusCode < 400;

            let description = `${req.method} ${req.path}`;
            if (userEmail) {
                description = `${userEmail} performed ${action} on ${resourceType}`;
            }

            await AuditLog.log({
                tenantId: tenantId || ('000000000000000000000000' as any),
                userId,
                userEmail,
                userRole,
                action,
                resourceType,
                resourceId: req.params?.id as any,
                description,
                ipAddress: req.ip || (req as any).connection?.remoteAddress,
                userAgent: req.headers['user-agent'],
                method: req.method,
                endpoint: req.originalUrl,
                isSuccess,
                errorMessage: !isSuccess ? res.jsonBody?.message : undefined,
                metadata: {
                    statusCode: res.statusCode,
                    responseTime: Date.now() - startTime
                }
            });
        } catch (error: any) {
            console.error('Audit logging error:', error.message);
        }
    });

    next();
};
