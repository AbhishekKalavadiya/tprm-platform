// backend/config/rolePermissions.js
/**
 * Default permissions for each role. MUST mirror AuthGuard.js permission map
 * and frontend AuthContext.tsx rolePermissions. See memory:
 * permissions_augment_model.md.
 */
module.exports = {
    Administrator: [
        'dashboard_view',
        'vendors_manage', 'vendors_view',
        'assessments_manage', 'assessments_view',
        'questionnaires_manage',
        'users_manage',
        'reports_view',
        'settings_manage',
        'risks_view', 'risks_manage', 'risks_approve',
        'risks_override_approve', 'risks_escalate_manage'
    ],
    'Risk Manager': [
        'dashboard_view',
        'vendors_manage', 'vendors_view',
        'assessments_manage', 'assessments_view',
        'reports_view',
        'questionnaires_manage',
        'users_manage',
        'risks_view', 'risks_manage', 'risks_approve', 'risks_override_approve'
    ],
    'Business Manager': [
        'dashboard_view',
        'vendors_view',
        'risks_view', 'risks_escalate_manage'
    ],
    Reviewer: ['dashboard_view', 'assessments_view', 'vendors_view', 'risks_view'],
    Collaborator: ['dashboard_view', 'assessments_view'],
    'Business Owner': [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'risks_view', 'risks_approve'
    ],
    Assessor: [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'risks_view', 'risks_manage'
    ],
    Vendor: ['dashboard_view', 'assessments_view', 'risks_view', 'risks_respond'],
    Auditor: [
        'dashboard_view', 'vendors_view', 'assessments_view', 'reports_view', 'risks_view'
    ]
};
