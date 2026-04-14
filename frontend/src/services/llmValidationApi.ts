/**
 * =============================================================================
 * LLM Validation API Client
 * =============================================================================
 */

import api from './api';

// Types
export interface LlmSuggestion {
    jobId: string;
    socStatus: 'found_consistent' | 'found_conflicting' | 'not_found';
    findingType: 'contradiction' | 'evidence_insufficient' | 'control_missing' | 'none' | null;
    severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'None' | null;
    description: string | null;
    evidenceQuote: string | null;
    socSection: string | null;
    conflictDetail: string | null;
    controlsMapped: string[];
    confidence: number | null;
    status: 'pending' | 'accepted' | 'dismissed';
    dismissedReason?: string;
    createdAt: string | null;
}

export interface ValidationJobStatus {
    _id: string;
    assessmentId: string;
    status: string;
    progress: { questionsTotal: number; questionsDone: number };
    cost: { inputTokens: number; outputTokens: number; estimatedUsd: number; budgetCapUsd: number };
    suggestionsCreated: number;
    suggestionsDropped: number;
    error: string | null;
    completedAt: string | null;
}

export interface SanitizedDocPreview {
    _id: string;
    originalFileName: string;
    sanitizedText: string | null;
    statistics: {
        totalEntities: number;
        byType: Record<string, number>;
        confidenceScore: number;
        warnings: string[];
    };
    approved: boolean;
}

export interface UploadResult {
    jobId: string;
    docId: string;
    status: string;
    statistics: SanitizedDocPreview['statistics'];
    parseWarnings: string[];
}

// API functions
const basePath = (assessmentId: string) => `/assessments/${assessmentId}/llm-validation`;

export const llmValidationApi = {
    upload: (assessmentId: string, file: File) => {
        const formData = new FormData();
        formData.append('complianceDocument', file);
        return api.post<{ success: boolean; data: UploadResult }>(
            `${basePath(assessmentId)}/upload`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }
        );
    },

    getSanitizedDocument: (assessmentId: string, docId: string) =>
        api.get<{ success: boolean; data: SanitizedDocPreview }>(
            `${basePath(assessmentId)}/sanitized/${docId}`
        ),

    approveSanitization: (assessmentId: string, docId: string) =>
        api.post<{ success: boolean }>(`${basePath(assessmentId)}/approve-sanitization/${docId}`),

    runValidation: (assessmentId: string) =>
        api.post<{ success: boolean; data: { jobId: string } }>(`${basePath(assessmentId)}/run`),

    getStatus: (assessmentId: string) =>
        api.get<{ success: boolean; data: ValidationJobStatus | null }>(`${basePath(assessmentId)}/status`),

    acceptSuggestion: (assessmentId: string, questionId: string) =>
        api.post(`${basePath(assessmentId)}/suggestions/${questionId}/accept`),

    dismissSuggestion: (assessmentId: string, questionId: string, reason: string) =>
        api.post(`${basePath(assessmentId)}/suggestions/${questionId}/dismiss`, { reason }),

    deleteDocument: (assessmentId: string, docId: string) =>
        api.delete(`${basePath(assessmentId)}/document/${docId}`)
};

