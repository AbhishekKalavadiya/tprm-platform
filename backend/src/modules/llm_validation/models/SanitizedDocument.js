/**
 * =============================================================================
 * SanitizedDocument Model (LLM Validation Module)
 * =============================================================================
 *
 * Stores metadata about a sanitized compliance document.
 * The actual sanitized text lives on disk; this record tracks masking stats,
 * confidence, approval state, and expiry.
 *
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const MaskingEntrySchema = new mongoose.Schema({
    type: {
        type: String,
        required: true
        // e.g. 'VENDOR_NAME','PERSON','EMAIL','PHONE','SSN','CREDIT_CARD','IP','URL','DOMAIN','ORG','ADDRESS'
    },
    placeholder: { type: String, required: true },
    source: {
        type: String,
        enum: ['deny_list', 'regex', 'gemini_ner', 'compromise_ner', 'dictionary', 'fuzzy_match', 'verification_sweep', 'dynamic_product_extractor'],
        required: true
    },
    positions: [Number]
}, { _id: false });

const SanitizedDocumentSchema = new mongoose.Schema({
    assessmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assessment',
        required: true,
        index: true
    },
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        required: true
    },
    originalFileName: { type: String, required: true },
    originalMimeType: { type: String, required: true },
    originalSizeBytes: { type: Number, required: true },
    documentType: {
        type: String,
        enum: ['soc2_type1', 'soc2_type2', 'iso27001', 'pentest', 'policy', 'hipaa', 'pci_dss', 'other'],
        default: 'other'
    },
    sanitizedTextPath: { type: String, required: false },
    sanitizedTextContent: { type: String, required: false },
    maskingMetadata: [MaskingEntrySchema],
    statistics: {
        totalEntities: { type: Number, default: 0 },
        byType: { type: mongoose.Schema.Types.Mixed, default: {} },
        confidenceScore: { type: Number, default: 1.0, min: 0, max: 1 },
        warnings: [String]
    },
    approved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: true }
}, { timestamps: true });

module.exports = (db) => db.models.SanitizedDocument || db.model('SanitizedDocument', SanitizedDocumentSchema);
