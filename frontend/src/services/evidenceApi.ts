/**
 * =============================================================================
 * Evidence Intelligence API Client
 * =============================================================================
 */

import api from './api';

// Types

export interface ExtractedFinding {
    _id: string;
    controlId: string | null;
    controlObjective: string | null;
    result: 'no_exceptions' | 'exception_noted' | 'not_tested' | 'qualified';
    description: string;
    managementResponse: string | null;
    evidenceQuote: string | null;
    severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';
}

export interface Contradiction {
    _id: string;
    questionId: string;
    questionText: string;
    vendorClaim: string;
    evidenceReality: string;
    vendorQuote: string | null;
    evidenceQuote: string | null;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: 'direct_contradiction' | 'scope_mismatch' | 'temporal_gap' | 'partial_implementation' | 'missing_evidence';
    suggestedFollowUp: string | null;
    status: 'open' | 'acknowledged' | 'resolved' | 'dismissed';
    resolvedBy: string | null;
    resolvedAt: string | null;
    resolutionNote: string | null;
}

export interface EvidenceScoreBreakdown {
    documentFreshness: number;
    documentCompleteness: number;
    contradictionPenalty: number;
    evidenceCoverage: number;
}

export interface DocumentMeta {
    documentType: string;
    auditorFirm: string | null;
    auditPeriodStart: string | null;
    auditPeriodEnd: string | null;
    opinionType: string | null;
    subserviceOrganizations: { name: string; method: string }[];
    trustServiceCategories: string[];
    totalControlsTested: number | null;
    totalExceptions: number | null;
}

export interface EvidenceIntelligence {
    _id: string;
    sanitizedDocumentId: string;
    assessmentId: string;
    vendorId: string;
    status: 'extracting' | 'extracted' | 'detecting_contradictions' | 'completed' | 'failed';
    documentMeta: DocumentMeta;
    findings: ExtractedFinding[];
    contradictions: Contradiction[];
    evidenceScore: {
        score: number | null;
        breakdown: EvidenceScoreBreakdown;
    };
    cost: { inputTokens: number; outputTokens: number; estimatedUsd: number };
    error: string | null;
    completedAt: string | null;
    createdAt: string;
}

// API functions

const basePath = (assessmentId: string) => `/assessments/${assessmentId}/evidence`;

export const evidenceApi = {
    extract: (assessmentId: string) =>
        api.post<{ success: boolean; message: string }>(`${basePath(assessmentId)}/extract`),

    getIntelligence: (assessmentId: string) =>
        api.get<{ success: boolean; data: EvidenceIntelligence | null }>(`${basePath(assessmentId)}/intelligence`),

    getVendorHistory: (assessmentId: string, vendorId: string) =>
        api.get<{ success: boolean; data: EvidenceIntelligence[] }>(
            `${basePath(assessmentId)}/vendor-history?vendorId=${vendorId}`
        ),

    updateContradiction: (assessmentId: string, contradictionId: string, status: string, note?: string) =>
        api.patch<{ success: boolean; data: Contradiction }>(
            `${basePath(assessmentId)}/contradictions/${contradictionId}`,
            { status, note }
        ),

    rescore: (assessmentId: string) =>
        api.post<{ success: boolean; data: { score: number; breakdown: EvidenceScoreBreakdown } }>(
            `${basePath(assessmentId)}/rescore`
        ),

    reset: (assessmentId: string) =>
        api.post<{ success: boolean; message: string }>(`${basePath(assessmentId)}/reset`),
};
