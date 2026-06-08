export interface User {
    _id: string;
    id?: string;
    name: string;
    email: string;
    role: 'Administrator' | 'Collaborator' | 'Reviewer' | 'Assessor' | 'Business Owner' | 'Vendor' | 'Risk Manager' | 'Auditor' | 'GlobalAdmin';
    features: string[];
    tenantId: string | { _id: string; name: string };
    vendorId?: string;
    isActive: boolean;
    isSuperAdmin?: boolean;
    lastLogin?: string;
}

export interface Vendor {
    _id: string;
    vendorCode?: string;
    name: string;
    department?: string;
    description?: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    website?: string;
    dataElements?: string[]; // Added dataElements
    riskTier?: 'Critical' | 'High' | 'Medium' | 'Low';
    inherentRiskTier?: 'Critical' | 'High' | 'Medium' | 'Low' | 'Unassigned';
    riskScore?: number; // Automated risk score (0-100)
    tags?: string[]; // Added tags/labels
    vendor_status?: string; // For syncing with Risk Management
    status: 'Onboarding' | 'Pending Onboarding' | 'Active' | 'Under Review' | 'On Hold' | 'Rejected' | 'Offboarded' | 'Inherent Assessment' | 'Vendor In-Progress' | 'Completed' | 'Pending Approval';
    industry?: string;
    internalOwner?: string | User;
    businessOwnerId?: string | User;
    assessorId?: string | User;
    createdAt: string;
    offboardedAt?: string;
    offboardedBy?: string | User;
    offboardingReason?: string;
    offboardingNotes?: string;
    offboardingStatus?: string;
    isAutomatedArchive?: boolean;
    lastActivityDate?: string;
    scoringResults?: Record<string, {
        score: number;
        label: string;
        color: string;
        calculatedAt: string;
    }>;
    statusHistory?: Array<{
        status: string;
        changedBy: string | User;
        changedAt: string;
        reason?: string;
    }>;
    // Risk Counts
    hasRisks?: boolean;
    totalRisks?: number;
    criticalRisksCount?: number;
    highRisksCount?: number;
    openRisksCount?: number;
    // Reassessment Configuration
    reassessment_frequency?: number;
    last_reassessment_date?: string;
    next_reassessment_due?: string;
}

export interface Risk {
    _id: string;
    riskId: string;
    title: string;
    description: string;
    sourceType: string;
    vendorId: string | Vendor | { _id: string; name: string; vendor_status?: string };
    assessmentId?: string | Assessment | { _id: string; name: string; assessmentType?: string };
    riskOwnerId?: string | { _id: string; name: string; email: string };
    reviewerId?: string | { _id: string; name: string; email: string };
    adminApprovalStatus?: 'Draft' | 'Pending Admin Review' | 'Approved' | 'Rejected';
    riskTypeId?: string | { _id: string; name: string; colorCode: string };
    riskLevel: 'Critical' | 'High' | 'Medium' | 'Low';
    riskTreatment: string;
    currentStatus: string;
    remediationPlan?: {
        status: string;
        dueDate: string;
    };
    identifiedDate: string;
    isOverdue?: boolean;
}

export interface Assessment {
    _id: string;
    name: string;
    vendorId: string | Vendor;
    questionnaireId: string | { _id: string; title: string, name?: string, questions?: Question[] };
    status: 'Draft' | 'Sent' | 'In Progress' | 'Submitted' | 'Under Review' | 'Pending Approval' | 'Completed' | 'Rejected' | 'Approved';
    assessmentType?: 'Vendor' | 'Inherent' | 'Offboard';
    assessment_type?: 'Initial' | 'Periodic';
    assessment_number?: number;
    previous_assessment_id?: string;
    linkedAssessmentId?: string | Assessment; // Adding the correct field from backend
    current_stage?: 'Inherent Risk' | 'Vendor Questionnaire' | 'Review' | 'Complete' | 'Findings' | 'Pending Approval' | 'Approved' | 'Rejected';

    // Approval
    approval_decision?: 'Approved' | 'Approved with Conditions' | 'Rejected' | null;
    approval_notes?: string;

    // Detailed Status Objects (Single Assessment Model)
    inherentRisk?: {
        status?: 'Not Started' | 'In Progress' | 'Complete' | 'Completed';
        tier?: 'Critical' | 'High' | 'Medium' | 'Low';
        justification?: string;
        assessedBy?: string;
        assessedAt?: string;
    };
    vendorQuestionnaire?: {
        status?: 'Not Started' | 'Sent' | 'In Progress' | 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed';
        sentAt?: string;
        submittedAt?: string;
    };
    review?: {
        status?: 'Not Started' | 'In Progress' | 'Complete' | 'Completed';
        startedAt?: string;
        completedAt?: string;
        reviewerId?: string;
    };

    riskLevel?: 'Critical' | 'High' | 'Medium' | 'Low';
    riskScore?: number;
    score?: number;
    dueDate: string;
    submittedDate?: string;
    completedDate?: string;
    sentDate?: string;
    startedDate?: string;
    reviewStartedDate?: string;
    reviewedBy?: string | User;
    approvedBy?: string | User;
    invitedVendorEmail?: string;
    triggeredBy?: string;              // NEW: Parent inherent assessment ID
    triggeredAssessments?: string[];   // NEW: Child vendor assessment IDs

    decisionNotes?: string;
    initiatedBy: string | User;
    assignedTo?: string | User;
    responses?: any[];
    createdAt: string;
    updatedAt?: string;
}

// NEW: Trigger Rules Types
export interface RuleCondition {
    questionId: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than' | 'in' | 'not_in';
    value: any;
}

export interface TriggerRule {
    id: string;
    name: string;
    vendorQuestionnaireId: string;
    conditions: RuleCondition[];
    logicalOperator: 'AND' | 'OR';
}

export interface Questionnaire {
    _id: string;
    title: string;
    description?: string;
    questions: Question[];
    createdBy: string;
    createdAt: string;
    type?: string;
    version?: number;
    estimatedTime?: number;
    isActive?: boolean;
    isDefault?: boolean;
    usageType?: 'Inherent' | 'Vendor';
    triggerRules?: TriggerRule[];
    scoringConfig?: {
        modelId?: string;
        scoringMode?: 'Quantitative' | 'Qualitative';
        formulaId?: string;
    };
}

export interface QuestionOption {
    label: string;
    value: string;
}

export interface Question {
    questionId: string;
    text: string;
    type: 'Text' | 'Yes/No' | 'Yes/No/NA' | 'Multiple Choice' | 'Select' | 'Multiple-Select' | 'Date' | 'File Upload' | 'Free Text' | 'Single-Select' | 'Numeric';
    options?: QuestionOption[];
    required?: boolean;
    isRequired?: boolean;
    isScored?: boolean;
    weight?: number;
    helpText?: string;
    category?: string;
    securityDomainId?: string;
    conditionalLogic?: {
        triggerQuestionId: string;
        triggerOperator: string;
        triggerValue: string;
    };
    order?: number;
}

export interface SecurityDomain {
    _id: string;
    name: string;
    description: string;
    icon: string;
    order: number;
    isActive: boolean;
    createdAt: string;
}

export interface TrustCardDomainSummary {
    domainId: string | null;
    domainName: string;
    domainIcon: string;
    summary: string[];
    questionCount: number;
    order: number;
}

export interface TrustCardSharedAccess {
    _id: string;
    email: string;
    accessToken: string;
    sharedAt: string;
    sharedBy?: string | User;
    lastAccessedAt: string | null;
}

export interface TrustCard {
    _id: string;
    vendorId: string;
    assessmentId: string;
    cardNumber: string;
    publicToken: string;
    vendorName: string;
    vendorIndustry: string;
    vendorDescription: string;
    riskTier: 'Critical' | 'High' | 'Medium' | 'Low' | null;
    riskScore: number | null;
    assessedBy: string;
    assessedAt: string;
    questionnaireName: string;
    questionnaireType: string;
    completionRate: number;
    domainSummaries: TrustCardDomainSummary[];
    certifications: { name: string; validUntil: string | null; status: string }[];
    status: 'generating' | 'completed' | 'failed';
    error: string | null;
    generatedBy: string | User;
    sharedAccess: TrustCardSharedAccess[];
    isPublic: boolean;
    version: number;
    createdAt: string;
    updatedAt: string;
}

export interface AuditLog {
    _id: string;
    action: string;
    actor: {
        userId: string;
        email: string;
        role: string;
    };
    resource: {
        type: string;
        id: string;
    };
    description: string;
    timestamp: string;
    status: 'Success' | 'Failure';
}

export interface ApiError {
    success: false;
    message: string;
    errors?: any[];
}

export interface ApiResponse<T> {
    success: true;
    data: T;
    message?: string;
}

// NEW: Tenant Config Types
export interface RiskLevel {
    _id?: string;
    label: string;
    value: number;
    color: string;
    minScore?: number;
    maxScore?: number;
    description?: string;
}

export interface ScoringModel {
    _id: string;
    name: string;
    type: 'Quantitative' | 'Qualitative';
    description?: string;
    levels: RiskLevel[];
    isDefault: boolean;
}

// Visual Formula Builder Token Types
export interface FormulaToken {
    id: string;
    type: 'variable' | 'operator' | 'function' | 'value' | 'parenthesis';
    value: string;
    label: string;
    color?: string;
}

export interface RiskFormula { // Formula config
    _id: string;
    name: string;
    type: 'Weighted Average' | 'Max Value' | 'Sum' | 'Custom';
    isActive?: boolean;   // New field
    expression?: string;
    tokens?: FormulaToken[]; // NEW: Visual token representation
    variables?: Array<{
        id: string;
        type: 'Question' | 'Formula' | 'System';
        label: string;
    }>;
    isVisibleOnVendorProfile?: boolean;
    isDefault?: boolean;
    ranges?: {
        min: number;
        max: number;
        label: string;
        color: string;
    }[];
}

export interface ContractValueThreshold {
    min: number;
    max: number | null;
    score: number;
}

export interface RiskScoreMappings {
    industry?: Record<string, number>;
    dataElements?: Record<string, number>;
    contractValue?: ContractValueThreshold[];
    compliance?: Record<string, number>;
    complianceBaseScore?: number;
}

export interface TenantConfig {
    _id: string;
    tenantId: string;
    scoringModels: ScoringModel[];
    riskFormulas: RiskFormula[];
    riskFactorWeights?: {
        industry: number;
        dataElements: number;
        assessmentScore: number;
        contractValue: number;
        compliance: number;
    };
    riskScoreMappings?: RiskScoreMappings;
    updatedAt: string;
}

// ============================================================================= 
// CM (Continuous Monitoring) Types
// =============================================================================

export interface CMVendor {
    _id: string;
    name: string;
    primaryDomain: string;
    description?: string;
    tags?: string[];
    monitoringStatus: 'active' | 'paused' | 'archived';
    currentRiskScore?: number;
    riskScore?: number; // Alias for UI
    stats?: {
        assetsDiscovered?: number;
        lastScan?: string;
    };
    lastScoredAt?: string;
    discoveredDomains?: Array<{
        domain: string;
        discoveredAt: string;
    }>;
    discoveredIps?: Array<{
        ip: string;
        asn?: string;
        discoveredAt: string;
    }>;
    createdAt: string;
    updatedAt: string;
}

export interface CMFinding {
    _id: string;
    vendorId: string;
    type: 'TECHNICAL' | 'BREACH' | 'NEWS_EVENT' | 'VULNERABILITY' | 'EXPOSURE';
    eventCategory?: 'BREACH' | 'RANSOMWARE' | 'LAWSUIT' | 'FINANCIAL' | 'REGULATORY' | 'OTHER';
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
    title: string;
    description?: string;
    evidenceRef?: string;
    source?: {
        connectorId?: string;
        sourceName?: string;
        sourceUrl?: string;
        confidence?: number;
    };
    scoreImpact?: number;
    status: 'OPEN' | 'RESOLVED' | 'SUPPRESSED' | 'FALSE_POSITIVE';
    observedAt: string;
    createdAt: string;
    technicalDetails?: {
        articleUrl?: string;
        source?: string;
        publishedDate?: string;
        matchedKeyword?: string;
        snippet?: string;
        assetType?: string;
        value?: string;
        [key: string]: any;
    };
}

export interface CMScore {
    _id: string;
    vendorId: string;
    score: number;
    breakdown?: {
        technical?: number;
        breach?: number;
        news?: number;
        vulnerability?: number;
    };
    scoreDelta?: number;
    calculatedAt: string;
}

export interface CMConnector {
    _id: string;
    connectorKey: string;
    name: string;
    description?: string;
    type: 'PULL_API' | 'STREAM' | 'SCRAPER' | 'FILE_FEED' | 'NEWS_MONITOR';
    status: 'DRAFT' | 'CONFIGURED' | 'APPROVED' | 'ACTIVE' | 'DISABLED';
    supportedTiers?: ('starter' | 'growth' | 'enterprise')[];
    createdAt: string;
}

