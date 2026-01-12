/**
 * =============================================================================
 * Assessment Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Schema } from 'mongoose';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export interface IAttachment {
    fileName?: string;
    fileUrl?: string;
    fileType?: string;
    uploadedAt: Date;
}

export interface IInternalComment {
    userId: mongoose.Types.ObjectId;
    comment?: string;
    createdAt: Date;
}

export interface IFollowUpQuestion {
    question?: string;
    askedBy: mongoose.Types.ObjectId;
    askedAt: Date;
    response?: string;
    respondedAt?: Date;
}

export type ResponseStatus = 'Pending' | 'Answered' | 'Needs Clarification' | 'Accepted' | 'Flagged';

export interface IResponse {
    _id?: mongoose.Types.ObjectId;
    questionId: string;
    answer: any;
    attachments: IAttachment[];
    comment?: string;
    internalComments: IInternalComment[];
    followUpQuestions: IFollowUpQuestion[];
    status: ResponseStatus;
    score?: number;
    updatedAt: Date;
}

export interface IDocument {
    name?: string;
    fileName?: string;
    fileUrl?: string;
    fileType?: string;
    uploadedBy: mongoose.Types.ObjectId;
    uploadedAt: Date;
}

export interface INote {
    userId: mongoose.Types.ObjectId;
    note?: string;
    isInternal: boolean;
    createdAt: Date;
}

export interface IInherentRisk {
    tier: 'Critical' | 'High' | 'Medium' | 'Low';
    justification?: string;
    assessedBy?: mongoose.Types.ObjectId;
    assessedAt?: Date;
}

export type AssessmentStatus = 'Draft' | 'Sent' | 'In Progress' | 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed' | 'Pending Approval' | 'Closed';
export type AssessmentType = 'Inherent' | 'Vendor';
export type Decision = 'Approve' | 'Approve with Conditions' | 'Reject' | 'Defer';
export type RiskLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface IAssessment extends Document {
    tenantId: mongoose.Types.ObjectId;
    vendorId: mongoose.Types.ObjectId;
    questionnaireId: mongoose.Types.ObjectId;
    name: string;
    assessmentType: AssessmentType;
    linkedAssessmentId?: mongoose.Types.ObjectId;
    triggeredBy?: mongoose.Types.ObjectId;           // NEW: Parent inherent assessment (if this is a triggered vendor assessment)
    triggeredAssessments?: mongoose.Types.ObjectId[]; // NEW: Child vendor assessments (if this is an inherent assessment)
    status: AssessmentStatus;
    responses: IResponse[];
    dueDate: Date;
    reminderSent: boolean;
    lastReminderDate?: Date;
    initiatedBy: mongoose.Types.ObjectId;
    assignedTo?: mongoose.Types.ObjectId;
    reviewedBy?: mongoose.Types.ObjectId;
    approvedBy?: mongoose.Types.ObjectId;
    collaborators: mongoose.Types.ObjectId[];
    inherentRisk?: IInherentRisk;
    riskScore?: number;
    riskLevel?: RiskLevel;
    decision?: Decision;
    decisionNotes?: string;
    sentDate?: Date;
    startedDate?: Date;
    submittedDate?: Date;
    reviewStartedDate?: Date;
    completedDate?: Date;
    documents: IDocument[];
    notes: INote[];
    createdAt: Date;
    updatedAt: Date;
    progress: number;
    isOverdue: boolean;
    calculateRiskScore(): Promise<number | null>;
}

// =============================================================================
// Response Sub-Schema
// =============================================================================
const ResponseSchema = new Schema<IResponse>({
    questionId: {
        type: String,
        required: true
    },
    answer: {
        type: Schema.Types.Mixed,
        default: null
    },
    attachments: [{
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedAt: { type: Date, default: Date.now }
    }],
    internalComments: [{
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        comment: String,
        createdAt: { type: Date, default: Date.now }
    }],
    followUpQuestions: [{
        question: String,
        askedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        askedAt: { type: Date, default: Date.now },
        response: String,
        respondedAt: Date
    }],
    status: {
        type: String,
        enum: ['Pending', 'Answered', 'Needs Clarification', 'Accepted', 'Flagged'],
        default: 'Pending'
    },
    score: { type: Number, default: null },
    comment: { type: String, default: '' },
    updatedAt: { type: Date, default: Date.now }
}, { _id: true });

// =============================================================================
// Assessment Schema Definition
// =============================================================================
const AssessmentSchema = new Schema<IAssessment>({
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },
    vendorId: {
        type: Schema.Types.ObjectId,
        ref: 'Vendor',
        required: [true, 'Vendor ID is required']
    },
    questionnaireId: {
        type: Schema.Types.ObjectId,
        ref: 'Questionnaire',
        required: [true, 'Questionnaire ID is required']
    },
    name: {
        type: String,
        required: [true, 'Assessment name is required'],
        trim: true
    },
    assessmentType: {
        type: String,
        enum: ['Inherent', 'Vendor'],
        default: 'Vendor'
    },
    linkedAssessmentId: {
        type: Schema.Types.ObjectId,
        ref: 'Assessment'
    },
    triggeredBy: {
        type: Schema.Types.ObjectId,
        ref: 'Assessment'  // Parent inherent assessment
    },
    triggeredAssessments: [{
        type: Schema.Types.ObjectId,
        ref: 'Assessment'  // Child vendor assessments
    }],
    status: {
        type: String,
        enum: ['Draft', 'Sent', 'In Progress', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed', 'Pending Approval', 'Closed'],
        default: 'Draft'
    },
    responses: [ResponseSchema],
    dueDate: {
        type: Date,
        required: [true, 'Due date is required']
    },
    reminderSent: { type: Boolean, default: false },
    lastReminderDate: Date,
    initiatedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Initiator is required']
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    collaborators: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    inherentRisk: {
        tier: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: 'Medium' },
        justification: String,
        assessedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        assessedAt: Date
    },
    riskScore: { type: Number, min: 0, max: 100, default: null },
    riskLevel: { type: String, enum: ['Critical', 'High', 'Medium', 'Low', null], default: null },
    decision: { type: String, enum: ['Approve', 'Approve with Conditions', 'Reject', 'Defer', null], default: null },
    decisionNotes: { type: String, maxlength: [5000, 'Decision notes cannot exceed 5000 characters'] },
    sentDate: Date,
    startedDate: Date,
    submittedDate: Date,
    reviewStartedDate: Date,
    completedDate: Date,
    documents: [{
        name: String,
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        uploadedAt: { type: Date, default: Date.now }
    }],
    notes: [{
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        note: String,
        isInternal: { type: Boolean, default: true },
        createdAt: { type: Date, default: Date.now }
    }]
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
AssessmentSchema.index({ tenantId: 1, status: 1 });
AssessmentSchema.index({ tenantId: 1, vendorId: 1 });
AssessmentSchema.index({ tenantId: 1, dueDate: 1 });
AssessmentSchema.index({ assignedTo: 1, status: 1 });

// =============================================================================
// Virtual Properties
// =============================================================================
AssessmentSchema.virtual('progress').get(function () {
    if (!this.responses || this.responses.length === 0) return 0;
    const answered = this.responses.filter(r => r.status !== 'Pending').length;
    return Math.round((answered / this.responses.length) * 100);
});

AssessmentSchema.virtual('isOverdue').get(function () {
    if (!this.dueDate) return false;
    return new Date() > this.dueDate && !['Approved', 'Rejected', 'Closed'].includes(this.status);
});

AssessmentSchema.set('toJSON', { virtuals: true });
AssessmentSchema.set('toObject', { virtuals: true });

// =============================================================================
// Instance Methods
// =============================================================================
AssessmentSchema.methods.calculateRiskScore = async function (): Promise<number | null> {
    const Questionnaire = mongoose.model('Questionnaire');
    const questionnaire = await Questionnaire.findById(this.questionnaireId);

    if (!questionnaire) return null;

    let totalScore = 0;
    let totalWeight = 0;

    for (const response of this.responses) {
        const question = (questionnaire as any).questions.find(
            (q: any) => q.questionId === response.questionId
        );

        if (question && response.score !== null) {
            totalScore += response.score * question.weight;
            totalWeight += question.weight;
        }
    }

    if (totalWeight === 0) return null;

    this.riskScore = Math.round((totalScore / totalWeight) * 100) / 100;

    if (this.riskScore >= 80) this.riskLevel = 'Low';
    else if (this.riskScore >= 60) this.riskLevel = 'Medium';
    else if (this.riskScore >= 40) this.riskLevel = 'High';
    else this.riskLevel = 'Critical';

    return this.riskScore;
};

export default mongoose.model<IAssessment>('Assessment', AssessmentSchema);
