/**
 * =============================================================================
 * AuditLog Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Model, Schema } from 'mongoose';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export type AuditAction =
    | 'LOGIN' | 'LOGOUT' | 'LOGIN_FAILED' | 'PASSWORD_CHANGE' | 'PASSWORD_RESET'
    | 'USER_CREATE' | 'USER_UPDATE' | 'USER_DELETE' | 'USER_INVITE'
    | 'VENDOR_CREATE' | 'VENDOR_UPDATE' | 'VENDOR_DELETE' | 'VENDOR_STATUS_CHANGE'
    | 'QUESTIONNAIRE_CREATE' | 'QUESTIONNAIRE_IMPORT' | 'QUESTIONNAIRE_UPDATE' | 'QUESTIONNAIRE_DELETE'
    | 'ASSESSMENT_CREATE' | 'ASSESSMENT_SEND' | 'ASSESSMENT_START' | 'ASSESSMENT_SUBMIT'
    | 'ASSESSMENT_REVIEW' | 'ASSESSMENT_APPROVE' | 'ASSESSMENT_REJECT' | 'ASSESSMENT_CLOSE' | 'ASSESSMENT_UPDATE'
    | 'RESPONSE_SUBMIT' | 'RESPONSE_UPDATE' | 'FOLLOWUP_QUESTION' | 'FOLLOWUP_RESPONSE' | 'ASSESSMENT_RESPONSE_FLAG'
    | 'DOCUMENT_UPLOAD' | 'DOCUMENT_DELETE' | 'DOCUMENT_DOWNLOAD'
    | 'SYSTEM_ERROR' | 'SETTING_CHANGE' | 'EXPORT_DATA' | 'OTHER';

export type ResourceType = 'User' | 'Vendor' | 'Questionnaire' | 'Assessment' | 'Document' | 'Tenant' | 'System';

export interface IAuditLogInput {
    tenantId: mongoose.Types.ObjectId;
    userId?: mongoose.Types.ObjectId;
    userEmail?: string;
    userRole?: string;
    action: AuditAction;
    resourceType?: ResourceType;
    resourceId?: mongoose.Types.ObjectId;
    description: string;
    previousState?: any;
    newState?: any;
    ipAddress?: string;
    userAgent?: string;
    method?: string;
    endpoint?: string;
    isSuccess?: boolean;
    errorMessage?: string;
    metadata?: any;
}

export interface IAuditLog extends Document {
    tenantId: mongoose.Types.ObjectId;
    userId?: mongoose.Types.ObjectId;
    userEmail?: string;
    userRole?: string;
    action: AuditAction;
    resourceType?: ResourceType;
    resourceId?: mongoose.Types.ObjectId;
    description: string;
    previousState?: any;
    newState?: any;
    ipAddress?: string;
    userAgent?: string;
    method?: string;
    endpoint?: string;
    isSuccess: boolean;
    errorMessage?: string;
    metadata?: any;
    createdAt: Date;
    updatedAt: Date;
}

export interface IAuditLogModel extends Model<IAuditLog> {
    log(logData: IAuditLogInput): Promise<IAuditLog | null>;
    getResourceHistory(tenantId: mongoose.Types.ObjectId, resourceType: ResourceType, resourceId: mongoose.Types.ObjectId): Promise<IAuditLog[]>;
    getUserActivity(tenantId: mongoose.Types.ObjectId, userId: mongoose.Types.ObjectId, limit?: number): Promise<IAuditLog[]>;
}

// =============================================================================
// AuditLog Schema Definition
// =============================================================================
const AuditLogSchema = new Schema<IAuditLog>({
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    userEmail: { type: String },
    userRole: { type: String },
    action: {
        type: String,
        required: [true, 'Action is required'],
        enum: [
            'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'PASSWORD_CHANGE', 'PASSWORD_RESET',
            'USER_CREATE', 'USER_UPDATE', 'USER_DELETE', 'USER_INVITE',
            'VENDOR_CREATE', 'VENDOR_UPDATE', 'VENDOR_DELETE', 'VENDOR_STATUS_CHANGE',
            'QUESTIONNAIRE_CREATE', 'QUESTIONNAIRE_IMPORT', 'QUESTIONNAIRE_UPDATE', 'QUESTIONNAIRE_DELETE',
            'ASSESSMENT_CREATE', 'ASSESSMENT_SEND', 'ASSESSMENT_START', 'ASSESSMENT_SUBMIT',
            'ASSESSMENT_REVIEW', 'ASSESSMENT_APPROVE', 'ASSESSMENT_REJECT', 'ASSESSMENT_CLOSE', 'ASSESSMENT_UPDATE',
            'RESPONSE_SUBMIT', 'RESPONSE_UPDATE', 'FOLLOWUP_QUESTION', 'FOLLOWUP_RESPONSE', 'ASSESSMENT_RESPONSE_FLAG',
            'DOCUMENT_UPLOAD', 'DOCUMENT_DELETE', 'DOCUMENT_DOWNLOAD',
            'SYSTEM_ERROR', 'SETTING_CHANGE', 'EXPORT_DATA', 'OTHER'
        ]
    },
    resourceType: { type: String, enum: ['User', 'Vendor', 'Questionnaire', 'Assessment', 'Document', 'Tenant', 'System'] },
    resourceId: { type: Schema.Types.ObjectId },
    description: { type: String, required: [true, 'Description is required'], maxlength: [1000, 'Description cannot exceed 1000 characters'] },
    previousState: { type: Schema.Types.Mixed },
    newState: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    userAgent: { type: String },
    method: { type: String },
    endpoint: { type: String },
    isSuccess: { type: Boolean, default: true },
    errorMessage: { type: String },
    metadata: { type: Schema.Types.Mixed }
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
AuditLogSchema.index({ tenantId: 1, createdAt: -1 });
AuditLogSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });
AuditLogSchema.index({ tenantId: 1, resourceType: 1, resourceId: 1 });
AuditLogSchema.index({ tenantId: 1, action: 1, createdAt: -1 });

// =============================================================================
// Static Methods
// =============================================================================
AuditLogSchema.statics.log = async function (logData: IAuditLogInput): Promise<IAuditLog | null> {
    try {
        const log = new this(logData);
        await log.save();
        return log;
    } catch (error) {
        console.error('Audit log error:', error);
        return null;
    }
};

AuditLogSchema.statics.getResourceHistory = function (
    tenantId: mongoose.Types.ObjectId,
    resourceType: ResourceType,
    resourceId: mongoose.Types.ObjectId
): Promise<IAuditLog[]> {
    return this.find({ tenantId, resourceType, resourceId })
        .sort({ createdAt: -1 })
        .populate('userId', 'name email')
        .limit(100);
};

AuditLogSchema.statics.getUserActivity = function (
    tenantId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId,
    limit: number = 50
): Promise<IAuditLog[]> {
    return this.find({ tenantId, userId })
        .sort({ createdAt: -1 })
        .limit(limit);
};

// Prevent modification
AuditLogSchema.pre('findOneAndUpdate', function () {
    throw new Error('Audit logs cannot be modified');
});

AuditLogSchema.pre('findOneAndDelete', function () {
    throw new Error('Audit logs cannot be deleted');
});

export default mongoose.model<IAuditLog, IAuditLogModel>('AuditLog', AuditLogSchema);
