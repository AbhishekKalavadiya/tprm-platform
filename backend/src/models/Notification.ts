/**
 * =============================================================================
 * Notification Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Schema } from 'mongoose';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export type NotificationType = 'ASSESSMENT_ASSIGNED' | 'ASSESSMENT_SUBMITTED' | 'ASSESSMENT_APPROVED' | 'ASSESSMENT_REJECTED' | 'ASSESSMENT_REVIEW_NEEDED' | 'SYSTEM';

export interface INotification extends Document {
    tenantId: mongoose.Types.ObjectId;
    recipient: mongoose.Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    resourceId?: mongoose.Types.ObjectId;
    resourceType: string;
    isRead: boolean;
    createdAt: Date;
}

// =============================================================================
// Notification Schema Definition
// =============================================================================
const NotificationSchema = new Schema<INotification>({
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: true
    },
    recipient: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['ASSESSMENT_ASSIGNED', 'ASSESSMENT_SUBMITTED', 'ASSESSMENT_APPROVED', 'ASSESSMENT_REJECTED', 'ASSESSMENT_REVIEW_NEEDED', 'SYSTEM'],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    resourceId: {
        type: Schema.Types.ObjectId,
        ref: 'Assessment'
    },
    resourceType: {
        type: String,
        default: 'Assessment'
    },
    isRead: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

export default mongoose.model<INotification>('Notification', NotificationSchema);
