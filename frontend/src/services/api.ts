/**
 * =============================================================================
 * API Service (TypeScript)
 * =============================================================================
 */

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from 'axios';

// Base URL for API calls (without /api suffix) - used for file URLs
export const API_BASE_URL = 
    process.env.REACT_APP_API_URL || 
    (process.env.NODE_ENV === 'production' ? window.location.origin.replace('fe.vercel.app', 'be.vercel.app') : 'http://localhost:5002');

// Create axios instance with base configuration
const api: AxiosInstance = axios.create({
    baseURL: `${API_BASE_URL}/api`, // Pointing to backend port 5002 (Port 5001 has conflicts)
    timeout: 10000
});

// Request Interceptor
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Add Tenant ID if available (for multi-tenant backend)
        const tenantId = localStorage.getItem('tenantId');
        if (tenantId) {
            config.headers['x-tenant-id'] = tenantId;
        }

        return config;
    },
    (error: AxiosError) => {
        return Promise.reject(error);
    }
);

// Response Interceptor
api.interceptors.response.use(
    (response: AxiosResponse) => {
        return response;
    },
    (error: AxiosError) => {
        if (error.response && error.response.status === 401) {
            // Check if it's the check-auth call (/auth/me)
            // If so, let AuthContext handle the error (don't force redirect)
            if (error.config?.url?.includes('/auth/me')) {
                return Promise.reject(error);
            }

            // For other 401s (e.g. session expired while using app), redirect
            localStorage.removeItem('token');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }

        if (!error.response) {
            console.error('Network error - server may be down');
        }

        return Promise.reject(error);
    }
);

export default api;
