/**
 * =============================================================================
 * Auth Context (TypeScript)
 * =============================================================================
 */

import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import api from '../services/api';
import { User, ApiResponse } from '../types';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<ApiResponse<any>>;
    register: (userData: any) => Promise<ApiResponse<any>>;
    logout: () => Promise<void>;
    hasRole: (...roles: string[]) => boolean | null;
    hasPermission: (permission: string) => boolean | null;
    isAuthenticated: boolean;
    // CM Module flags
    cmEnabled: boolean;
    cmTier: 'starter' | 'growth' | 'enterprise' | null;
    tprmEnabled: boolean;
    // LLM Validation
    llmValidationEnabled: boolean;
    activate: (activationData: any) => Promise<ApiResponse<any>>;
}

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const response = await api.get('/auth/me');
                    const { user: userData, tenant, featureFlags } = response.data.data;
                    // API now provides isSuperAdmin property
                    // Merge tenant + featureFlags into user object
                    setUser({ ...userData, tenant, featureFlags: featureFlags || {} });
                } catch (error: any) {
                    // Only clear token if it's an auth error
                    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
                        localStorage.removeItem('token');
                        localStorage.removeItem('tenantId');
                        setUser(null);
                    }
                    // For other errors (500, network), keep token but maybe show offline state
                    console.error('Auth verification failed:', error);
                }
            }
            setLoading(false);
        };
        checkAuth();
    }, []);

    const login = async (email: string, password: string) => {
        const response = await api.post('/auth/login', { email, password });
        const { token, user } = response.data.data;

        localStorage.setItem('token', token);
        if (user.tenantId) {
            localStorage.setItem('tenantId', user.tenantId);
        }
        setUser(user);

        return response.data;
    };

    const register = async (userData: any) => {
        const response = await api.post('/auth/register', userData);
        const { token, user } = response.data.data;

        localStorage.setItem('token', token);
        // Register return might have different structure, check user object
        if (user.tenantId || user.tenant) {
            localStorage.setItem('tenantId', user.tenantId || user.tenant);
        }
        setUser(user);

        return response.data;
    };

    const activate = async (activationData: any) => {
        const response = await api.post('/auth/activate', activationData);
        const { token, user } = response.data.data;

        localStorage.setItem('token', token);
        if (user.tenantId) {
            localStorage.setItem('tenantId', user.tenantId);
        }
        setUser(user);

        return response.data;
    };

    const logout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (error) {
            // Ignore error
        }
        localStorage.removeItem('token');
        localStorage.removeItem('tenantId');
        setUser(null);
    };

    const hasPermission = (permission: string) => {
        if (!user) return false;

        if (user.role === 'Administrator') return true;

        // Feature-based check (AUGMENT model — must match backend AuthGuard.js).
        // Feature flags grant access immediately; if not present, fall through
        // to role-based defaults below (features augment roles, they do not replace them).
        if (user.features && user.features.length > 0 && user.features.includes(permission)) {
            return true;
        }

        // Role permissions - MUST MATCH backend AuthGuard.js permissions
        const rolePermissions: Record<string, string[]> = {
            'Risk Manager': [
                'dashboard_view', 'vendors_manage', 'vendors_view',
                'assessments_manage', 'assessments_view',
                'reports_view', 'audit_view',
                'questionnaires_view', 'questionnaires_manage',
                'users_manage', 'attributes_manage',
                'cm_view', 'cm_manage',
                'risks_view', 'risks_manage', 'risks_approve', 'risks_override_approve',
                'approve_risks',  // Approval workflow permission
                'llm_validation_run'
            ],
            'Business Manager': [
                'dashboard_view', 'vendors_view',
                'risks_view', 'risks_escalate_manage'
            ],
            'Reviewer': ['dashboard_view', 'assessments_view', 'vendors_view', 'questionnaires_view', 'risks_view'],
            'Collaborator': ['dashboard_view', 'assessments_view'],
            'Business Owner': [
                'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
                'questionnaires_view', 'risks_view', 'risks_approve',
                'cm_view'  // Live Vendor Dashboard (read-only, filtered to their vendors)
            ],
            'Assessor': ['dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage', 'questionnaires_view', 'risks_view', 'risks_manage', 'llm_validation_run'],
            'Vendor': ['dashboard_view', 'assessments_view', 'questionnaires_view', 'risks_view', 'risks_respond'],
            'Auditor': ['dashboard_view', 'vendors_view', 'assessments_view', 'reports_view', 'audit_view', 'cm_view', 'questionnaires_view', 'risks_view']
        };

        const defaults = rolePermissions[user.role] || [];
        return defaults.includes(permission);
    };

    const hasRole = (...roles: string[]) => {
        return user && roles.includes(user.role);
    };

    // Extract CM flags from user's tenant (when backend sends it)
    // For now, default to false until backend is updated
    const cmEnabled = (user as any)?.tenant?.modules?.cmEnabled || false;
    const cmTier = (user as any)?.tenant?.modules?.cmTier || null;
    const tprmEnabled = (user as any)?.tenant?.modules?.tprmEnabled !== false; // Default true
    const llmValidationEnabled = (user as any)?.featureFlags?.llmValidationEnabled || false;

    const value: AuthContextType = {
        user,
        loading,
        login,
        register,
        logout,
        hasRole,
        hasPermission,
        isAuthenticated: !!user,
        cmEnabled,
        cmTier,
        tprmEnabled,
        llmValidationEnabled,
        activate
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
