/**
 * =============================================================================
 * Vendor Model - MongoDB Schema (TypeScript)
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

export interface IContract {
    startDate?: Date;
    endDate?: Date;
    value?: number;
    renewalDate?: Date;
}

export interface IDataClassification {
    handlesPersonalData: boolean;
    handlesFinancialData: boolean;
    handlesHealthData: boolean;
    dataTypes: string[];
}

export interface ICertification {
    name?: string;
    issueDate?: Date;
    expiryDate?: Date;
    documentUrl?: string;
}

export type RiskTier = 'Critical' | 'High' | 'Medium' | 'Low';
export type VendorStatus = 'Onboarding' | 'Inherent Assessment' | 'Vendor In-Progress' | 'Under Review' | 'Completed' | 'On Hold' | 'Rejected' | 'Offboarded';
export type Industry = 'IT Services' | 'Cloud Provider' | 'SaaS' | 'Consulting' | 'Financial Services' | 'Healthcare' | 'Manufacturing' | 'Marketing' | 'Legal' | 'HR Services' | 'Other';

export interface IVendor extends Document {
    tenantId: mongoose.Types.ObjectId;
    name: string;
    department?: string;
    description?: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    website?: string;
    address?: IAddress;
    industry: Industry;
    servicesProvided: string[];
    dataElements: string[];
    riskTier?: RiskTier;
    status: VendorStatus;
    internalOwner?: mongoose.Types.ObjectId;
    assessorId?: mongoose.Types.ObjectId;
    inherentRiskTier?: RiskTier;
    businessOwnerId?: mongoose.Types.ObjectId;
    contract?: IContract;
    dataClassification?: IDataClassification;
    certifications: ICertification[];
    internalNotes?: string;
    lastAssessmentDate?: Date;
    nextAssessmentDate?: Date;
    riskScore?: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

// =============================================================================
// Vendor Schema Definition
// =============================================================================
const VendorSchema = new Schema<IVendor>({
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },
    name: {
        type: String,
        required: [true, 'Vendor name is required'],
        trim: true,
        maxlength: [200, 'Vendor name cannot exceed 200 characters']
    },
    description: {
        type: String,
        maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    contactName: {
        type: String,
        required: [true, 'Contact name is required'],
        trim: true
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
    website: {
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
    industry: {
        type: String,
        enum: ['IT Services', 'Cloud Provider', 'SaaS', 'Consulting', 'Financial Services', 'Healthcare', 'Manufacturing', 'Marketing', 'Legal', 'HR Services', 'Other'],
        default: 'Other'
    },
    servicesProvided: [{
        type: String,
        trim: true
    }],
    dataElements: [{
        type: String,
        trim: true
    }],
    riskTier: {
        type: String,
        enum: {
            values: ['Critical', 'High', 'Medium', 'Low'],
            message: '{VALUE} is not a valid risk tier'
        },
        default: null
    },
    status: {
        type: String,
        enum: ['Onboarding', 'Inherent Assessment', 'Vendor In-Progress', 'Under Review', 'Completed', 'On Hold', 'Rejected', 'Offboarded'],
        default: 'Onboarding'
    },
    internalOwner: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    assessorId: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    inherentRiskTier: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low'],
        default: null
    },
    businessOwnerId: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    contract: {
        startDate: Date,
        endDate: Date,
        value: Number,
        renewalDate: Date
    },
    dataClassification: {
        handlesPersonalData: { type: Boolean, default: false },
        handlesFinancialData: { type: Boolean, default: false },
        handlesHealthData: { type: Boolean, default: false },
        dataTypes: [{ type: String }]
    },
    certifications: [{
        name: String,
        issueDate: Date,
        expiryDate: Date,
        documentUrl: String
    }],
    internalNotes: {
        type: String,
        maxlength: [5000, 'Notes cannot exceed 5000 characters']
    },
    lastAssessmentDate: {
        type: Date,
        default: null
    },
    nextAssessmentDate: {
        type: Date,
        default: null
    },
    riskScore: {
        type: Number,
        min: 0,
        max: 100,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    },
    department: {
        type: String,
        trim: true,
        default: null
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes for Performance
// =============================================================================
// Compound index for uniqueness of Name + Department per Tenant
VendorSchema.index({ tenantId: 1, name: 1, department: 1 }, { unique: true });
// VendorSchema.index({ tenantId: 1, name: 1 }); // Old index removed
VendorSchema.index({ tenantId: 1, status: 1 });
VendorSchema.index({ tenantId: 1, riskTier: 1 });

// =============================================================================
// Virtual Properties
// =============================================================================
VendorSchema.virtual('assessments', {
    ref: 'Assessment',
    localField: '_id',
    foreignField: 'vendorId'
});

VendorSchema.set('toJSON', { virtuals: true });
VendorSchema.set('toObject', { virtuals: true });

export default mongoose.model<IVendor>('Vendor', VendorSchema);
