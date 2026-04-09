/**
 * Remediation API client — wraps the shared axios instance with typed helpers.
 */
import api from './api';

export interface RemediationStep {
    stepNumber: number;
    title: string;
    description: string;
    estimatedEffort?: string;
    responsibilities?: string[];
}

export interface RemediationTemplate {
    _id: string;
    templateId: string;
    name: string;
    description?: string;
    riskLevels: string[];
    remediationSteps: RemediationStep[];
    requiredEvidence: Array<{ type: string; description: string; examples?: string[] }>;
    usageCount: number;
}

export interface Evidence {
    _id: string;
    evidenceId: string;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    evidenceType: string;
    description?: string;
    uploadedBy: { _id: string; name: string; role: string };
    uploadedAt: string;
    isValidated: boolean;
    validationStatus: 'pending' | 'approved' | 'rejected';
    validationNotes?: string;
}

export const remediationApi = {
    submitPlan: (riskId: string, payload: { steps: RemediationStep[]; templateId?: string; businessManagerId?: string }) =>
        api.post(`/risks/${riskId}/remediation-plan`, payload).then(r => r.data),
    approvePlan: (riskId: string, comments: string) =>
        api.post(`/risks/${riskId}/remediation-plan/approve`, { comments }).then(r => r.data),
    rejectPlan: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation-plan/reject`, { reason }).then(r => r.data),
    overridePlan: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation-plan/approve-override`, { reason }).then(r => r.data),
    readyForValidation: (riskId: string) =>
        api.post(`/risks/${riskId}/remediation/ready-for-validation`, {}).then(r => r.data),
    validate: (riskId: string, notes: string) =>
        api.post(`/risks/${riskId}/remediation/validate`, { notes }).then(r => r.data),
    rejectValidation: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation/validate/reject`, { reason }).then(r => r.data),
    finalApprove: (riskId: string, comments: string) =>
        api.post(`/risks/${riskId}/remediation/final-approve`, { comments }).then(r => r.data),
    finalApproveOverride: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation/final-approve-override`, { reason }).then(r => r.data),
    escalationApprove: (riskId: string, extendDays: number) =>
        api.post(`/risks/${riskId}/escalation/approve`, { extendDays }).then(r => r.data),
    escalationReject: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/escalation/reject`, { reason }).then(r => r.data),
    assignBusinessManager: (riskId: string, businessManagerId: string) =>
        api.post(`/risks/${riskId}/assign-business-manager`, { businessManagerId }).then(r => r.data),

    listEvidence: (riskId: string): Promise<{ success: boolean; data: Evidence[] }> =>
        api.get(`/risks/${riskId}/evidence`).then(r => r.data),
    uploadEvidence: (riskId: string, formData: FormData) =>
        api.post(`/risks/${riskId}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data),
    updateEvidence: (riskId: string, evidenceId: string, data: { description?: string; evidenceType?: string }) =>
        api.put(`/risks/${riskId}/evidence/${evidenceId}`, data).then(r => r.data),
    deleteEvidence: (riskId: string, evidenceId: string) =>
        api.delete(`/risks/${riskId}/evidence/${evidenceId}`).then(r => r.data),
    validateEvidence: (riskId: string, evidenceId: string, status: 'approved' | 'rejected', notes: string) =>
        api.post(`/risks/${riskId}/evidence/${evidenceId}/validate`, { status, notes }).then(r => r.data),

    listTemplates: (filters?: { riskTypeId?: string; riskCategoryId?: string; riskLevel?: string }) =>
        api.get('/remediation-templates', { params: filters }).then(r => r.data),
    getTemplate: (id: string) => api.get(`/remediation-templates/${id}`).then(r => r.data),
    createTemplate: (data: Partial<RemediationTemplate>) => api.post('/remediation-templates', data).then(r => r.data),
    updateTemplate: (id: string, data: Partial<RemediationTemplate>) => api.put(`/remediation-templates/${id}`, data).then(r => r.data),
    deleteTemplate: (id: string) => api.delete(`/remediation-templates/${id}`).then(r => r.data),
    suggestTemplates: (riskTypeId: string, riskCategoryId: string, riskLevel: string) =>
        api.post('/remediation-templates/suggest', { riskTypeId, riskCategoryId, riskLevel }).then(r => r.data),

    getSla: () => api.get('/admin/remediation-sla').then(r => r.data),
    updateSla: (data: any) => api.put('/admin/remediation-sla', data).then(r => r.data),
};
