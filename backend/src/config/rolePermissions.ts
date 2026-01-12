/**
 * =============================================================================
 * Role Permissions Configuration (TypeScript)
 * =============================================================================
 */

export type Permission =
    | 'dashboard_view'
    | 'vendors_manage'
    | 'vendors_view'
    | 'assessments_manage'
    | 'assessments_view'
    | 'questionnaires_manage'
    | 'users_manage'
    | 'reports_view';

export type Role =
    | 'Administrator'
    | 'Risk Manager'
    | 'Reviewer'
    | 'Collaborator'
    | 'Business Owner'
    | 'Assessor'
    | 'Vendor'
    | 'Auditor';

const rolePermissions: Record<Role, Permission[]> = {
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

export default rolePermissions;
