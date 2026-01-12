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
                    setUser(response.data.data.user);
                } catch (error) {
                    localStorage.removeItem('token');
                    setUser(null);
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
        setUser(user);

        return response.data;
    };

    const register = async (userData: any) => {
        const response = await api.post('/auth/register', userData);
        const { token, user } = response.data.data;

        localStorage.setItem('token', token);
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
        setUser(null);
    };

    const hasPermission = (permission: string) => {
        if (!user) return false;

        if (user.role === 'Administrator') return true;

        if (user.features && user.features.length > 0) {
            return user.features.includes(permission);
        }

        const rolePermissions: Record<string, string[]> = {
            'Risk Manager': ['dashboard_view', 'vendors_manage', 'vendors_view', 'assessments_manage', 'assessments_view', 'reports_view', 'questionnaires_manage', 'users_manage'],
            'Reviewer': ['dashboard_view', 'assessments_view', 'vendors_view'],
            'Collaborator': ['dashboard_view', 'assessments_view'],
            'Business Owner': ['dashboard_view', 'vendors_view', 'assessments_view'],
            'Assessor': ['dashboard_view', 'vendors_view', 'assessments_view'],
            'Vendor': ['dashboard_view', 'assessments_view'],
            'Auditor': ['dashboard_view', 'vendors_view', 'assessments_view', 'reports_view']
        };

        const defaults = rolePermissions[user.role] || [];
        return defaults.includes(permission);
    };

    const hasRole = (...roles: string[]) => {
        return user && roles.includes(user.role);
    };

    const value: AuthContextType = {
        user,
        loading,
        login,
        register,
        logout,
        hasRole,
        hasPermission,
        isAuthenticated: !!user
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
