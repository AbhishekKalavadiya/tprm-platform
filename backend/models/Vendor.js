/**
 * =============================================================================
 * Vendor Model - MongoDB Schema
 * =============================================================================
 * 
 * Represents a third-party vendor/supplier being assessed.
 * Vendors are assigned risk tiers and can have multiple assessments.
 * 
 * Risk Tiers:
 * - Critical: Highest risk, most scrutiny required
 * - High: Significant risk
 * - Medium: Moderate risk
 * - Low: Minimal risk
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Vendor Schema Definition
// =============================================================================
const VendorSchema = new mongoose.Schema({
    // Auto-generated vendor code (VND-000001)
    vendorCode: {
        type: String,
        unique: true,
        sparse: true,
        index: true
    },

    // Vendor company name
    name: {
        type: String,
        required: [true, 'Vendor name is required'],
        trim: true,
        maxlength: [200, 'Vendor name cannot exceed 200 characters']
    },

    // Vendor description/notes
    description: {
        type: String,
        maxlength: [2000, 'Description cannot exceed 2000 characters']
    },

    // Department (e.g. IT, HR, Legal)
    department: {
        type: String,
        trim: true
    },

    // Data Elements (e.g. PII, PHI) - linking to Frontend
    dataElements: [{
        type: String,
        trim: true
    }],

    // Primary contact information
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

    // Vendor website
    website: {
        type: String,
        trim: true
    },

    // Business address
    address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },

    // Industry/Category
    industry: {
        type: String,
        enum: [
            'IT Services',
            'Cloud Provider',
            'SaaS',
            'Consulting',
            'Financial Services',
            'Healthcare',
            'Manufacturing',
            'Marketing',
            'Legal',
            'HR Services',
            'Other'
        ],
        default: 'Other'
    },

    // Services provided by this vendor
    servicesProvided: [{
        type: String,
        trim: true
    }],

    // Initial/Inherent Risk Tier assigned during onboarding
    riskTier: {
        type: String,
        enum: {
            values: ['Critical', 'High', 'Medium', 'Low'],
            message: '{VALUE} is not a valid risk tier'
        },
        default: null
    },

    // Current status in the assessment lifecycle (5-stage workflow)
    status: {
        type: String,
        enum: [
            'Onboarding',           // Stage 1: Vendor just added
            'Inherent Assessment',  // Stage 2: Inherent risk questionnaire sent to Business Owner
            'Vendor In-Progress',   // Stage 3: Waiting for vendor to answer assessment
            'Under Review',         // Stage 4: Assessor reviewing vendor responses
            'Completed',            // Stage 5: Assessment completed by assessor
            'On Hold',              // Temporarily paused
            'Rejected',             // Failed assessment
            'Offboarded'            // No longer a vendor
        ],
        default: 'Onboarding'
    },

    // Status Change History (Audit Trail)
    statusHistory: [{
        status: { type: String, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
        reason: { type: String, trim: true }
    }],

    // Business owner (internal user responsible for this vendor)
    internalOwner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Assessor (internal user who reviews vendor assessments)
    assessorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Inherent Risk Tier (Calculated from Inherent Assessment)
    inherentRiskTier: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low'],
        default: null
    },

    // Legacy field - keeping for backward compatibility or manual override
    businessOwnerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Contract information
    contract: {
        startDate: Date,
        endDate: Date,
        value: Number,        // Contract value in dollars
        renewalDate: Date
    },

    // Data handling classification
    dataClassification: {
        handlesPersonalData: {
            type: Boolean,
            default: false
        },
        handlesFinancialData: {
            type: Boolean,
            default: false
        },
        handlesHealthData: {
            type: Boolean,
            default: false
        },
        dataTypes: [{
            type: String
        }]
    },

    // Certifications/Compliance
    certifications: [{
        name: String,        // e.g., "SOC 2 Type II", "ISO 27001"
        issueDate: Date,
        expiryDate: Date,
        documentUrl: String
    }],

    // Internal notes (not visible to vendor)
    internalNotes: {
        type: String,
        maxlength: [5000, 'Notes cannot exceed 5000 characters']
    },

    // Last assessment date
    lastAssessmentDate: {
        type: Date,
        default: null
    },

    // Next scheduled assessment date
    nextAssessmentDate: {
        type: Date,
        default: null
    },

    // Overall risk score (calculated from assessments)
    riskScore: {
        type: Number,
        min: 0,
        max: 100,
        default: null
    },

    // Is vendor active
    isActive: {
        type: Boolean,
        default: true
    },

    // Offboarding Information
    offboardedAt: Date,
    offboardedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    offboardingReason: String,
    offboardingNotes: String,
    isAutomatedArchive: {
        type: Boolean,
        default: false
    },

    // Activity Tracking (for lifecycle automation)
    lastActivityDate: {
        type: Date,
        default: Date.now
    },

    // Tags/Labels for categorization and filtering
    tags: [{
        type: String,
        trim: true,
        maxlength: [50, 'Tag cannot exceed 50 characters']
    }],

    // Custom attributes (defined via Attribute Manager)
    customAttributes: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        default: new Map()
    },

    // Calculated Formula Results (NEW)
    // Stores the output of dynamic risk formulas
    // Map of formulaId -> { score: Number, label: String, color: String }
    scoringResults: {
        type: Map,
        of: {
            score: Number,
            label: String,
            color: String,
            calculatedAt: Date
        },
        default: new Map()
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes for Performance
// =============================================================================

// Indexes for common queries
VendorSchema.index({ name: 1 });
VendorSchema.index({ status: 1 });
VendorSchema.index({ riskTier: 1 });

// =============================================================================
// Virtual Properties
// =============================================================================

// Get all assessments for this vendor
VendorSchema.virtual('assessments', {
    ref: 'Assessment',
    localField: '_id',
    foreignField: 'vendorId'
});

// Enable virtuals in JSON output
VendorSchema.set('toJSON', { virtuals: true });
VendorSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Vendor', VendorSchema);
