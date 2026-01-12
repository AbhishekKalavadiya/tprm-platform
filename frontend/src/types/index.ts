export interface User {
    _id: string;
    id?: string;
    name: string;
    email: string;
    role: 'Administrator' | 'Collaborator' | 'Reviewer' | 'Assessor' | 'Business Owner' | 'Vendor' | 'Risk Manager' | 'Auditor';
    features: string[];
    tenantId: string | { _id: string; name: string };
    vendorId?: string;
    isActive: boolean;
    lastLogin?: string;
}

export interface Vendor {
    _id: string;
    name: string;
    department?: string;
    description?: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    website?: string;
    dataElements?: string[]; // Added dataElements
    riskTier?: 'Critical' | 'High' | 'Medium' | 'Low';
    status: 'Onboarding' | 'Pending Onboarding' | 'Active' | 'Under Review' | 'On Hold' | 'Rejected' | 'Offboarded' | 'Inherent Assessment' | 'Vendor In-Progress' | 'Completed' | 'Pending Approval';
    industry?: string;
    internalOwner?: string | User;
    businessOwnerId?: string | User;
    assessorId?: string | User;
    createdAt: string;
}

export interface Assessment {
    _id: string;
    name: string;
    vendorId: string | Vendor;
    questionnaireId: string | { _id: string; title: string, name?: string, questions?: Question[] };
    status: 'Draft' | 'Sent' | 'In Progress' | 'Submitted' | 'Under Review' | 'Pending Approval' | 'Completed' | 'Rejected' | 'Approved';
    assessmentType?: 'Vendor' | 'Inherent';
    riskLevel?: 'Critical' | 'High' | 'Medium' | 'Low';
    riskScore?: number;
    score?: number;
    dueDate: string;
    submittedDate?: string;
    completedDate?: string;
    sentDate?: string;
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
    usageType?: 'Inherent' | 'Vendor';  // NEW
    triggerRules?: TriggerRule[];        // NEW
}

export interface QuestionOption {
    label: string;
    value: string;
}

export interface Question {
    questionId: string;
    text: string;
    type: 'Text' | 'Yes/No' | 'Multiple Choice' | 'Select' | 'Multiple-Select' | 'Date' | 'File Upload' | 'Free Text' | 'Single-Select' | 'Numeric';
    options?: QuestionOption[];
    required?: boolean;
    isRequired?: boolean;
    weight?: number;
    helpText?: string;
    category?: string;
    conditionalLogic?: {
        triggerQuestionId: string;
        triggerOperator: string;
        triggerValue: string;
    };
    order?: number;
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
