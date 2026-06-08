/**
 * =============================================================================
 * AuthGuard Middleware (Security Gate 2)
 * =============================================================================
 * 
 * Responsibilities:
 * 1. Verify JWT Token
 * 2. Hydrate `req.user` using `req.db` (Tenant Connection)
 * 3. Enforce Permissions/Roles
 * 
 * Prerequisites:
 * - Must run AFTER `TenantResolver` (needs req.db)
 */

const jwt = require('jsonwebtoken');

/**
 * Basic Authentication Guard
 * Verifies token and attaches user.
 */
const AuthGuard = async (req, res, next) => {
    try {
        // 1. Extract Token
        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized. No token provided.'
            });
        }

        // 2. Verify Token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // 3. Verify Tenant Match (Security Check)
        // The token's tenantId must match the current request context
        if (req.tenant && decoded.tenantId && req.tenant._id.toString() !== decoded.tenantId) {
            console.warn(`[AuthGuard] Tenant Mismatch! Token: ${decoded.tenantId}, Header: ${req.tenant._id}`);
            return res.status(403).json({
                success: false,
                message: 'Token does not match current tenant context'
            });
        }

        // 4. Resolve Database Context if missing (Global Routes)
        if (!req.db && decoded.tenantId) {
            const { getMasterConnection } = require('../../../config/masterDb');
            const { getTenantConnection } = require('../../../config/dbManager');
            const MasterTenantSchema = require('../../modules/admin/models/MasterTenant');

            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenant = await MasterTenant.findOne({ _id: decoded.tenantId, isActive: true });

            if (tenant) {
                req.db = await getTenantConnection(tenant.databaseName);
                req.tenant = tenant;
            }
        }

        if (!req.db) {
            return res.status(400).json({
                success: false,
                message: 'No tenant context found for user hydration'
            });
        }

        // 5. Hydrate User from Tenant DB
        // Dynamic Model Loading (Safe Pattern)
        const UserModel = req.db.models.User || require('../../modules/access_control/models/User')(req.db);

        const user = await UserModel.findById(decoded.id).select('-password');

        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'User not found or inactive'
            });
        }

        req.user = user;
        next();

    } catch (error) {
        console.error('[AuthGuard] Error:', error.message);
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ success: false, message: 'Invalid Token' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, message: 'Token Expired' });
        }
        return res.status(500).json({
            success: false,
            message: 'Authentication Server Error'
        });
    }
};

/**
 * Permission/Role Guard
 * Usage: router.get('/', AuthGuard, RequirePermission('vendor:read'), controller)
 */
const RequirePermission = (requiredPermission) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'User not authenticated' });
        }

        const role = req.user.role;

        // 1. Admin Override (Full Access)
        if (role === 'Administrator' || role === 'GlobalAdmin') return next();

        // 2. Permission Mapping - Must match backend/config/rolePermissions.js
        const permissions = {
            // Assessment Permissions
            'assessments_view': ['Risk Manager', 'Assessor', 'Business Owner', 'Auditor', 'Vendor', 'Reviewer', 'Collaborator'],
            'assessments_manage': ['Risk Manager', 'Assessor', 'Business Owner'],

            // Questionnaire Permissions
            'questionnaires_view': ['Risk Manager', 'Assessor', 'Business Owner', 'Auditor', 'Reviewer', 'Vendor'], // Added Vendor
            'questionnaires_manage': ['Risk Manager'],

            // Vendor Permissions
            'vendors_view': ['Risk Manager', 'Assessor', 'Business Owner', 'Auditor', 'Reviewer', 'Business Manager'],
            'vendors_manage': ['Risk Manager'],

            // User Management
            'users_manage': ['Risk Manager'],

            // Settings (Admin-only)
            'settings_manage': [], // Admin handled via override

            // Audit & Reporting
            'reports_view': ['Risk Manager', 'Auditor'],
            'audit_view': ['Risk Manager', 'Auditor'],

            // Attribute Manager
            'attributes_manage': ['Risk Manager'],

            // Continuous Monitoring
            'cm_view': ['Risk Manager', 'Auditor', 'Business Owner'],  // Business Owner: read-only Live Vendor Dashboard
            'cm_manage': ['Risk Manager'],                              // Full access to Live Vendor Dashboard

            // Risk Management
            'risks_view': ['Risk Manager', 'Assessor', 'Business Owner', 'Auditor', 'Vendor', 'Reviewer', 'Business Manager'],
            'risks_manage': ['Risk Manager', 'Assessor'],
            'risks_approve': ['Risk Manager', 'Business Owner'], // Admin handled via override; BO is second approver in remediation dual-approval
            'risks_respond': ['Vendor'], // Vendor response capability
            'risks_override_approve': ['Risk Manager'], // bypass dual-approval with justification; Admin handled via override
            'risks_escalate_manage': ['Business Manager'], // BM intervention on escalated risks; Admin handled via override

            // Approval Workflow (vendor approval via assessment)
            'approve_risks': ['Risk Manager'],  // Admin handled via override; controls approve/reject buttons

            // LLM Validation
            'llm_validation_run': ['Risk Manager', 'Assessor']  // Admin via override
        };

        // 2.1 Custom Permissions (Feature Flags) — Augment Role Permissions
        // If user has explicit feature permissions, those EXTEND role defaults.
        // A feature flag grants access immediately; if not present, fall through to role check.
        if (req.user.features && req.user.features.length > 0) {
            if (req.user.features.includes(requiredPermission)) {
                return next();
            }
            // Fall through to role-based check below (features augment, not override)
        }

        const allowedRoles = permissions[requiredPermission];

        // 3. Default Deny Logic
        if (!allowedRoles) {
            console.error(`[AuthGuard] Security Warning: Unhandled permission key: ${requiredPermission}`);
            return res.status(403).json({ success: false, message: 'Access Denied: Security Configuration Error' });
        }

        if (allowedRoles.includes(role)) {
            return next();
        }

        // 4. Fallback Deny
        console.warn(`[AuthGuard] Access Denied: User ${req.user._id} (Role: ${role}) lacks permission '${requiredPermission}'`);
        return res.status(403).json({
            success: false,
            message: `Access Denied: Role '${role}' lacks permission '${requiredPermission}'`
        });
    };
};

module.exports = { AuthGuard, RequirePermission };
