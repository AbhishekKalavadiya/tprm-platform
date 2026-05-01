/**
 * =============================================================================
 * TrustCard Model — Vendor Trust Card
 * =============================================================================
 *
 * A shareable, standardized security posture card generated after assessment.
 * Contains LLM-generated per-domain summaries from questionnaire answers.
 *
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');
const crypto = require('crypto');

const DomainSummarySchema = new mongoose.Schema({
    domainId: { type: mongoose.Schema.Types.ObjectId, ref: 'SecurityDomain', required: true },
    domainName: { type: String, required: true },
    domainIcon: { type: String, default: 'Shield' },
    summary: [{ type: String }], // Array of bullet points
    questionCount: { type: Number, default: 0 },
    order: { type: Number, default: 0 }
}, { _id: false });

const CertificationSchema = new mongoose.Schema({
    name: { type: String, required: true },
    validUntil: { type: Date, default: null },
    status: { type: String, enum: ['valid', 'expired', 'pending'], default: 'valid' }
}, { _id: false });

const SharedAccessSchema = new mongoose.Schema({
    email: { type: String, required: true },
    accessToken: { type: String, required: true },
    sharedAt: { type: Date, default: Date.now },
    sharedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastAccessedAt: { type: Date, default: null }
}, { _id: true });

const TrustCardSchema = new mongoose.Schema({
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
    questionnaireId: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire', required: true },

    // Card identity
    cardNumber: { type: String, unique: true }, // e.g. TC-2026-0001
    publicToken: { type: String }, // URL-safe token for public access

    // Vendor snapshot
    vendorName: { type: String, required: true },
    vendorIndustry: { type: String, default: '' },
    vendorDescription: { type: String, default: '' },
    riskTier: { type: String, enum: ['Critical', 'High', 'Medium', 'Low', null], default: null },
    riskScore: { type: Number, default: null },

    // Assessment metadata
    assessedBy: { type: String, required: true }, // Company name
    assessedAt: { type: Date, required: true },
    questionnaireName: { type: String, required: true },
    questionnaireType: { type: String, default: 'Custom' },
    completionRate: { type: Number, default: 0 }, // 0-100%

    // Domain summaries — the core content
    domainSummaries: [DomainSummarySchema],

    // Certifications
    certifications: [CertificationSchema],

    // Generation metadata
    status: {
        type: String,
        enum: ['generating', 'completed', 'failed'],
        default: 'generating'
    },
    error: { type: String, default: null },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Sharing
    sharedAccess: [SharedAccessSchema],
    isPublic: { type: Boolean, default: false }, // if true, no email gate needed

    // Version tracking for live updates
    version: { type: Number, default: 1 },
    previousVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrustCard', default: null }
}, { timestamps: true });

TrustCardSchema.index({ vendorId: 1, createdAt: -1 });
TrustCardSchema.index({ publicToken: 1 });
TrustCardSchema.index({ 'sharedAccess.accessToken': 1 });
TrustCardSchema.index({ 'sharedAccess.email': 1 });

// Generate unique card number before save
TrustCardSchema.pre('save', async function (next) {
    if (!this.cardNumber) {
        const year = new Date().getFullYear();
        const count = await this.constructor.countDocuments() + 1;
        this.cardNumber = `TC-${year}-${String(count).padStart(4, '0')}`;
    }
    if (!this.publicToken) {
        this.publicToken = crypto.randomBytes(32).toString('hex');
    }
    next();
});

const TrustCardFactory = (connection) => {
    if (connection.models.TrustCard) {
        return connection.models.TrustCard;
    }
    return connection.model('TrustCard', TrustCardSchema);
};

TrustCardFactory.schema = TrustCardSchema;

module.exports = TrustCardFactory;
