/**
 * Trust Card & Security Domain API Client
 */

import api from './api';
import { SecurityDomain, TrustCard } from '../types';

// =========================================================================
// Security Domains
// =========================================================================

export const securityDomainApi = {
    list: () => api.get<{ success: boolean; data: SecurityDomain[] }>('/security-domains'),

    listAll: () => api.get<{ success: boolean; data: SecurityDomain[] }>('/security-domains/all'),

    create: (data: { name: string; description?: string; icon?: string }) =>
        api.post<{ success: boolean; data: SecurityDomain }>('/security-domains', data),

    update: (id: string, data: Partial<SecurityDomain>) =>
        api.put<{ success: boolean; data: SecurityDomain }>(`/security-domains/${id}`, data),

    remove: (id: string) =>
        api.delete<{ success: boolean }>(`/security-domains/${id}`),

    reorder: (orderedIds: string[]) =>
        api.post<{ success: boolean }>('/security-domains/reorder', { orderedIds }),
};

// =========================================================================
// Trust Cards
// =========================================================================

export const trustCardApi = {
    list: () => api.get<{ success: boolean; data: TrustCard[] }>('/trust-cards'),

    get: (id: string) => api.get<{ success: boolean; data: TrustCard }>(`/trust-cards/${id}`),

    generate: (assessmentId: string) =>
        api.post<{ success: boolean; data: TrustCard }>('/trust-cards/generate', { assessmentId }),

    remove: (id: string) =>
        api.delete<{ success: boolean }>(`/trust-cards/${id}`),

    share: (id: string, email: string) =>
        api.post<{ success: boolean; data: { email: string; accessToken: string; shareUrl: string } }>(
            `/trust-cards/${id}/share`, { email }
        ),

    revokeAccess: (id: string, accessId: string) =>
        api.delete<{ success: boolean }>(`/trust-cards/${id}/share/${accessId}`),

    getPublic: (publicToken: string, accessToken?: string, email?: string) => {
        const params = new URLSearchParams();
        if (accessToken) params.set('token', accessToken);
        if (email) params.set('email', email);
        return api.get<{ success: boolean; data: TrustCard }>(
            `/trust-cards/public/${publicToken}?${params.toString()}`
        );
    },
};
