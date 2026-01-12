/**
 * =============================================================================
 * Questionnaire Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Schema } from 'mongoose';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export interface IOption {
    value?: string;
    label?: string;
    score?: number;
}

export interface IConditionalLogic {
    triggerQuestionId?: string;
    triggerOperator: 'equals' | 'not_equals' | 'contains';
    triggerValue?: string;
}

export type QuestionType = 'Yes/No' | 'Single-Select' | 'Multiple-Select' | 'Free Text' | 'Numeric' | 'Date' | 'File Upload';

export interface IQuestion {
    _id?: mongoose.Types.ObjectId;
    questionId: string;
    text: string;
    type: QuestionType;
    options: IOption[];
    isRequired: boolean;
    helpText?: string;
    category: string;
    weight: number;
    conditionalLogic?: IConditionalLogic;
    order: number;
}

export interface ICategory {
    name?: string;
    description?: string;
    order?: number;
}

export type QuestionnaireType = 'SIG Lite' | 'SIG Core' | 'ISO 27001' | 'CAIQ Lite' | 'Security Assessment' | 'Privacy Assessment' | 'Compliance Review' | 'Due Diligence' | 'Custom' | 'Standard';
export type UsageType = 'Inherent' | 'Vendor';

// =============================================================================
// Trigger Rules Interfaces (for Inherent Questionnaires)
// =============================================================================
export interface IRuleCondition {
    questionId: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than' | 'in' | 'not_in';
    value: any;
}

export interface ITriggerRule {
    id: string;
    name: string;
    vendorQuestionnaireId: mongoose.Types.ObjectId;
    conditions: IRuleCondition[];
    logicalOperator: 'AND' | 'OR';
}


export interface IQuestionnaire extends Document {
    tenantId: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    type: QuestionnaireType;
    usageType: UsageType;
    version: string;
    questions: IQuestion[];
    categories: ICategory[];
    estimatedTime: number;
    isTemplate: boolean;
    isActive: boolean;
    triggerRules?: ITriggerRule[];  // NEW: For Inherent questionnaires only
    createdBy?: mongoose.Types.ObjectId;
    lastModifiedBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    getQuestion(questionId: string): IQuestion | undefined;
    getQuestionsByCategory(category: string): IQuestion[];
}

// =============================================================================
// Question Sub-Schema
// =============================================================================
const QuestionSchema = new Schema<IQuestion>({
    questionId: {
        type: String,
        required: true
    },
    text: {
        type: String,
        required: [true, 'Question text is required'],
        maxlength: [2000, 'Question text cannot exceed 2000 characters']
    },
    type: {
        type: String,
        enum: ['Yes/No', 'Single-Select', 'Multiple-Select', 'Free Text', 'Numeric', 'Date', 'File Upload'],
        required: [true, 'Question type is required']
    },
    options: [{
        value: String,
        label: String,
        score: Number
    }],
    isRequired: {
        type: Boolean,
        default: true
    },
    helpText: {
        type: String,
        maxlength: [500, 'Help text cannot exceed 500 characters']
    },
    category: {
        type: String,
        default: 'General'
    },
    weight: {
        type: Number,
        default: 1,
        min: 0,
        max: 10
    },
    conditionalLogic: {
        triggerQuestionId: String,
        triggerOperator: {
            type: String,
            enum: ['equals', 'not_equals', 'contains'],
            default: 'equals'
        },
        triggerValue: String
    },
    order: {
        type: Number,
        default: 0
    }
}, { _id: true });

// =============================================================================
// Questionnaire Schema Definition
// =============================================================================
const QuestionnaireSchema = new Schema<IQuestionnaire>({
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
        type: String,
        maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    type: {
        type: String,
        enum: ['SIG Lite', 'SIG Core', 'ISO 27001', 'CAIQ Lite', 'Security Assessment', 'Privacy Assessment', 'Compliance Review', 'Due Diligence', 'Custom', 'Standard'],
        default: 'Custom'
    },
    usageType: {
        type: String,
        enum: ['Inherent', 'Vendor'],
        default: 'Vendor'
    },
    version: {
        type: String,
        default: '1.0'
    },
    questions: [QuestionSchema],
    categories: [{
        name: String,
        description: String,
        order: Number
    }],
    estimatedTime: {
        type: Number,
        default: 30
    },
    isTemplate: {
        type: Boolean,
        default: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    triggerRules: [{
        id: {
            type: String,
            required: true
        },
        name: {
            type: String,
            required: true
        },
        vendorQuestionnaireId: {
            type: Schema.Types.ObjectId,
            ref: 'Questionnaire',
            required: true
        },
        conditions: [{
            questionId: {
                type: String,
                required: true
            },
            operator: {
                type: String,
                enum: ['equals', 'not_equals', 'contains', 'greater_than', 'less_than', 'in', 'not_in'],
                required: true
            },
            value: Schema.Types.Mixed
        }],
        logicalOperator: {
            type: String,
            enum: ['AND', 'OR'],
            default: 'AND'
        }
    }],
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    lastModifiedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
QuestionnaireSchema.index({ tenantId: 1, title: 1 });
QuestionnaireSchema.index({ tenantId: 1, type: 1 });
QuestionnaireSchema.index({ tenantIdType: 1, isTemplate: 1 });

// =============================================================================
// Instance Methods
// =============================================================================
QuestionnaireSchema.methods.getQuestion = function (questionId: string): IQuestion | undefined {
    return this.questions.find((q: IQuestion) => q.questionId === questionId);
};

QuestionnaireSchema.methods.getQuestionsByCategory = function (category: string): IQuestion[] {
    return this.questions.filter((q: IQuestion) => q.category === category);
};

export default mongoose.model<IQuestionnaire>('Questionnaire', QuestionnaireSchema);
