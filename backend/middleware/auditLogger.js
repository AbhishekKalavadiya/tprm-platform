/**
 * =============================================================================
 * Audit Logger Middleware
 * =============================================================================
 * 
 * Automatically logs all API requests for audit trail compliance.
 * Creates an entry in AuditLog collection for each request.
 * =============================================================================
 */

const mongoose = require('mongoose');
const AuditLogFactory = require('../src/modules/shared/models/AuditLog');

/**
 * Map HTTP methods and paths to action types
 */
const getActionType = (method, path) => {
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

    // Custom Attribute actions
    if (path.includes('/custom-attributes')) {
        const isGroup = path.includes('/groups');
        const prefix = isGroup ? 'ATTRIBUTE_GROUP' : 'ATTRIBUTE';

        if (method === 'POST') return `${prefix}_CREATE`;
        if (method === 'PUT' || method === 'PATCH') return `${prefix}_UPDATE`;
        if (method === 'DELETE') return `${prefix}_DELETE`;
    }

    // Tenant actions
    if (path.includes('/tenants')) {
        if (path.includes('/settings')) return 'TENANT_SETTINGS_UPDATE';
        if (method === 'PUT' || method === 'PATCH') return 'TENANT_UPDATE';
    }

    return 'OTHER';
};

/**
 * Extract resource type from path
 */
const getResourceType = (path) => {
    if (path.includes('/users')) return 'User';
    if (path.includes('/vendors')) return 'Vendor';
    if (path.includes('/questionnaires')) return 'Questionnaire';
    if (path.includes('/assessments')) return 'Assessment';
    if (path.includes('/documents')) return 'Document';
    if (path.includes('/tenants')) return 'Tenant';
    if (path.includes('/custom-attributes')) {
        return path.includes('/groups') ? 'AttributeGroup' : 'Attribute';
    }
    return 'System';
};

/**
 * Audit Logger Middleware
 * Logs requests after response is sent (using response finish event)
 */
const auditLogger = (req, res, next) => {
    // Skip logging for health check and static files
    if (req.path === '/api/health' ||
        req.path.startsWith('/uploads') ||
        req.method === 'OPTIONS') {
        return next();
    }

    // Record start time
    const startTime = Date.now();

    // Store original json method
    const originalJson = res.json.bind(res);

    // Override json method to capture response
    res.json = (body) => {
        res.jsonBody = body;
        return originalJson(body);
    };

    // Log after response is finished
    res.on('finish', async () => {
        try {
            // Only log mutating operations and auth attempts
            // Skip if no database connection (TenantResolver failed)
            if (!req.db) return;

            // Only log mutating operations and auth attempts
            // Skip GET requests except for specific cases
            if (req.method === 'GET' &&
                !req.path.includes('/auth/') &&
                !req.path.includes('/export')) {
                return;
            }

            // Get user info if authenticated
            const userId = req.user?._id || null;
            const userEmail = req.user?.email || null;
            const userRole = req.user?.role || null;
            const tenantId = req.tenantId || req.user?.tenantId || null;

            // Skip if no tenant (except for login/register)
            if (!tenantId && !req.path.includes('/auth/')) {
                return;
            }

            const action = getActionType(req.method, req.path);
            const resourceType = getResourceType(req.path);
            const isSuccess = res.statusCode >= 200 && res.statusCode < 400;

            // Build description
            let description = `${req.method} ${req.path}`;
            if (userEmail) {
                if (action === 'OTHER') {
                    description = `${userEmail} performed ${req.method} ${req.path} on ${resourceType}`;
                } else {
                    description = `${userEmail} performed ${action} on ${resourceType}`;
                }
            }

            // Create audit log entry
            const AuditLogModel = AuditLogFactory(req.db);
            await AuditLogModel.log({
                tenantId: tenantId || '000000000000000000000000', // Default for auth
                userId,
                userEmail,
                userRole,
                action,
                resourceType,
                // Only pass a valid ObjectId — some routes use string segments like
                // "/weights" or "/formulas" as params.id, which would crash the
                // ObjectId cast on AuditLog.resourceId.
                resourceId: mongoose.Types.ObjectId.isValid(req.params?.id) ? req.params.id : null,
                description,
                ipAddress: req.ip || req.connection?.remoteAddress,
                userAgent: req.headers['user-agent'],
                method: req.method,
                endpoint: req.originalUrl,
                isSuccess,
                errorMessage: !isSuccess ? res.jsonBody?.message : null,
                metadata: {
                    statusCode: res.statusCode,
                    responseTime: Date.now() - startTime
                }
            });
        } catch (error) {
            // Don't let audit logging errors affect the request
            console.error('Audit logging error:', error.message);
        }
    });

    next();
};

module.exports = { auditLogger };
