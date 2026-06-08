/**
 * =============================================================================
 * Vendor Model (Vendors Module)
 * =============================================================================
 * 
 * Factory function to register Vendor model on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const VendorSchema = new mongoose.Schema({
    vendorCode: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: [true, 'Vendor name is required'], trim: true, maxlength: 200 },
    description: { type: String, maxlength: 2000 },
    department: { type: String, trim: true },
    dataElements: [{ type: String, trim: true }],
    contactName: { type: String, required: [true, 'Contact name is required'], trim: true },
    contactEmail: { type: String, required: [true, 'Contact email is required'], lowercase: true, trim: true },
    contactPhone: { type: String, trim: true },
    website: { type: String, trim: true },
    aliases: [{ type: String, trim: true }], // Known alternate names (brand, legal entity, subsidiary) for LLM sanitization deny list
    address: { street: String, city: String, state: String, country: String, zipCode: String },
    industry: { type: String, enum: ['IT Services', 'Cloud Provider', 'SaaS', 'Consulting', 'Financial Services', 'Healthcare', 'Manufacturing', 'Marketing', 'Legal', 'HR Services', 'Other'], default: 'Other' },
    servicesProvided: [{ type: String, trim: true }],
    riskTier: { type: String, enum: ['Critical', 'High', 'Medium', 'Low', 'Unassigned'], default: 'Unassigned' },
    status: { type: String, enum: ['Onboarding', 'Inherent Assessment', 'Vendor In-Progress', 'Under Review', 'Risk Management', 'Completed', 'On Hold', 'Rejected', 'Offboarded'], default: 'Onboarding' },
    vendor_status: { type: String, enum: ['Pending Onboarding', 'In Assessment', 'Pending Approval', 'Approved - Active', 'Rejected', 'Offboarded'], default: 'Pending Onboarding' },
    statusHistory: [{ status: { type: String, required: true }, changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, changedAt: { type: Date, default: Date.now }, reason: String }],
    internalOwner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assessorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inherentRiskTier: { type: String, enum: ['Critical', 'High', 'Medium', 'Low', 'Unassigned'], default: 'Unassigned' },
    inherentRiskScore: { type: Number, min: 0, default: null },
    businessOwnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Legacy compatibility
    contract: { startDate: Date, endDate: Date, value: Number, renewalDate: Date, paymentTerms: String, documentUrl: String },
    dataClassification: { handlesPersonalData: { type: Boolean, default: false }, handlesFinancialData: { type: Boolean, default: false }, handlesHealthData: { type: Boolean, default: false }, dataTypes: [String] },
    certifications: [{ name: String, issueDate: Date, expiryDate: Date, documentUrl: String }],
    internalNotes: { type: String, maxlength: 5000 },
    lastAssessmentDate: { type: Date, default: null },
    nextAssessmentDate: { type: Date, default: null },
    riskScore: { type: Number, min: 0, max: 100, default: null },
    isActive: { type: Boolean, default: true },
    offboardedAt: Date,
    offboardedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    offboardingReason: String,
    offboardingNotes: String,
    offboardingStatus: { type: String, enum: ['Pending Questionnaire', 'Pending Approval', 'Approved', null], default: null },
    offboardingAssessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment' },
    isAutomatedArchive: { type: Boolean, default: false },
    lastActivityDate: { type: Date, default: Date.now },
    tags: [{ type: String, trim: true, maxlength: 50 }],
    customAttributes: { type: Map, of: mongoose.Schema.Types.Mixed, default: new Map() },
    scoringResults: { type: Map, of: { score: Number, label: String, color: String, calculatedAt: Date }, default: new Map() },
    // Risk Management Fields
    hasRisks: { type: Boolean, default: false },
    totalRisks: { type: Number, default: 0 },
    criticalRisksCount: { type: Number, default: 0 },
    highRisksCount: { type: Number, default: 0 },
    openRisksCount: { type: Number, default: 0 },
    // Reassessment Configuration
    reassessment_frequency: { type: Number, default: 12, min: 1, max: 60 }, // months between reassessments
    last_reassessment_date: { type: Date, default: null },
    next_reassessment_due: { type: Date, default: null },
    // Evidence Intelligence Fields
    evidenceScore: { type: Number, min: 0, max: 100, default: null },
    evidenceScoreUpdatedAt: { type: Date, default: null },
    evidenceDocumentCount: { type: Number, default: 0 }
}, { timestamps: true });

// Indexes
VendorSchema.index({ name: 1 });
VendorSchema.index({ status: 1 });
VendorSchema.index({ riskTier: 1 });
VendorSchema.index({ vendor_status: 1 });

// Virtuals
VendorSchema.virtual('assessments', {
    ref: 'Assessment',
    localField: '_id',
    foreignField: 'vendorId'
});

VendorSchema.set('toJSON', { virtuals: true });
VendorSchema.set('toObject', { virtuals: true });

// Pre-save hook to auto-generate vendorCode (VND-000001)
VendorSchema.pre('save', async function (next) {
    if (this.isNew && !this.vendorCode) {
        try {
            const CounterFactory = require('../../shared/models/Counter');
            const Counter = CounterFactory(this.db || this.constructor.db);
            const seq = await Counter.getNextSequence('vendorCode');
            this.vendorCode = `VND-${String(seq).padStart(6, '0')}`;
        } catch (err) {
            console.error('[Vendor] Failed to generate vendorCode:', err.message);
        }
    }
    next();
});

// Factory Export
const VendorFactory = (connection) => {
    if (connection.models.Vendor) {
        return connection.models.Vendor;
    }
    return connection.model('Vendor', VendorSchema);
};

VendorFactory.schema = VendorSchema;

module.exports = VendorFactory;
