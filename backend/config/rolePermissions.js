// backend/config/rolePermissions.js
/**
 * Mapping of default permissions for each role.
 * This mirrors the frontend AuthContext rolePermissions.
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
        'reports_view'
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
    'Business Owner': ['dashboard_view', 'vendors_view', 'assessments_view'],
    Assessor: ['dashboard_view', 'assessments_view', 'questionnaires_manage'],
    Vendor: ['dashboard_view', 'vendors_view'],
    Auditor: ['reports_view']
};
