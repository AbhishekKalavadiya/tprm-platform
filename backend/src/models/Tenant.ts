/**
 * =============================================================================
 * Tenant Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Schema } from 'mongoose';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export interface IAddress {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    zipCode?: string;
}

export interface ISubscription {
    plan: 'Free' | 'Basic' | 'Professional' | 'Enterprise';
    maxUsers: number;
    maxVendors: number;
}

export interface ISettings {
    reminderDays: number;
    autoReminders: boolean;
    requireDocuments: boolean;
}

export type Industry = 'Technology' | 'Finance' | 'Healthcare' | 'Manufacturing' | 'Retail' | 'Government' | 'Education' | 'Other';

export interface ITenant extends Document {
    name: string;
    slug: string;
    description?: string;
    industry: Industry;
    contactEmail: string;
    contactPhone?: string;
    address?: IAddress;
    subscription: ISubscription;
    settings: ISettings;
    dataElementOptions: string[];
    isActive: boolean;
    logoUrl?: string;
    createdAt: Date;
    updatedAt: Date;
}

// =============================================================================
// Tenant Schema Definition
// =============================================================================
const TenantSchema = new Schema<ITenant>({
    name: {
        type: String,
        required: [true, 'Company name is required'],
        trim: true,
        maxlength: [200, 'Company name cannot exceed 200 characters']
    },
    slug: {
        type: String,
        unique: true,
        lowercase: true,
        trim: true
    },
    description: {
        type: String,
        maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    industry: {
        type: String,
        enum: ['Technology', 'Finance', 'Healthcare', 'Manufacturing', 'Retail', 'Government', 'Education', 'Other'],
        default: 'Other'
    },
    contactEmail: {
        type: String,
        required: [true, 'Contact email is required'],
        lowercase: true,
        trim: true
    },
    contactPhone: {
        type: String,
        trim: true
    },
    address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },
    subscription: {
        plan: { type: String, enum: ['Free', 'Basic', 'Professional', 'Enterprise'], default: 'Free' },
        maxUsers: { type: Number, default: 10 },
        maxVendors: { type: Number, default: 50 }
    },
    settings: {
        reminderDays: { type: Number, default: 7 },
        autoReminders: { type: Boolean, default: true },
        requireDocuments: { type: Boolean, default: false }
    },
    dataElementOptions: {
        type: [String],
        default: ['Sensitive', 'Restricted', 'Confidential', 'Internal', 'Public']
    },
    isActive: {
        type: Boolean,
        default: true
    },
    logoUrl: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

// =============================================================================
// Pre-save Middleware
// =============================================================================
TenantSchema.pre('save', function (next) {
    if (!this.slug) {
        this.slug = this.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }
    next();
});

// =============================================================================
// Virtual Properties
// =============================================================================
TenantSchema.virtual('users', {
    ref: 'User',
    localField: '_id',
    foreignField: 'tenantId'
});

TenantSchema.virtual('vendors', {
    ref: 'Vendor',
    localField: '_id',
    foreignField: 'tenantId'
});

TenantSchema.set('toJSON', { virtuals: true });
TenantSchema.set('toObject', { virtuals: true });

export default mongoose.model<ITenant>('Tenant', TenantSchema);
