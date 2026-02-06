// backend/config/rolePermissions.js
/**
 * Mapping of default permissions for each role.
 * This mirrors the frontend AuthContext rolePermissions.
 * 
 * Access Matrix per tprm_visualization_specs.md:
 * - Administrator: Full system access
 * - Risk Manager: Vendor management, assessments, approvals, reports
 * - Assessor: Review responses, validate claims, calculate scores
 * - Business Owner: Internal questionnaires, vendor context
 * - Vendor: Own questionnaire responses & documents
 * - Auditor: Read-only reports and logs
 */
module.exports = {
    Administrator: [
        'dashboard_view',
        'vendors_manage',
        'vendors_view',
        'assessments_manage',
        'assessments_view',
        'questionnaires_manage',
        'users_manage',
        'reports_view',
        'settings_manage'
    ],
    'Risk Manager': [
        'dashboard_view',
        'vendors_manage',
        'vendors_view',
        'assessments_manage',
        'assessments_view',
        'reports_view',
        'questionnaires_manage',
        'users_manage'
    ],
    Reviewer: ['dashboard_view', 'assessments_view', 'vendors_view'],
    Collaborator: ['dashboard_view', 'assessments_view'],
    'Business Owner': ['dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage'],
    Assessor: ['dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage'],
    Vendor: ['dashboard_view', 'assessments_view'],
    Auditor: ['dashboard_view', 'vendors_view', 'assessments_view', 'reports_view']
};

