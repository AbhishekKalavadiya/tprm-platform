/**
 * =============================================================================
 * Detection Model (LLM Validation Module)
 * =============================================================================
 *
 * Stores individual entity detections with offsets, confidence, and source.
 * Enables auditing of what was masked and why.
 *
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const DetectionSchema = new mongoose.Schema({
    sanitizedDocumentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SanitizedDocument',
        required: true,
        index: true
    },
    blockIndex: { type: Number, default: null },
    entityType: {
        type: String,
        required: true
        // VENDOR_NAME, PERSON, EMAIL, PHONE, SSN, CREDIT_CARD, IP, URL,
        // DOMAIN, ORG, ADDRESS, AUDITOR, LOCATION, REPORT_SUBJECT, DATE, PRODUCT, CERTIFICATE_ID, CONTEXTUAL
    },
    detectedText: { type: String, required: true },
    tokenValue: { type: String, required: true },  // e.g. [PERSON_1]
    startIndex: { type: Number, default: null },
    endIndex: { type: Number, default: null },
    confidence: { type: Number, default: 1.0, min: 0, max: 1 },
    detectorSource: {
        type: String,
        enum: ['deny_list', 'regex', 'dictionary', 'compromise_ner', 'fuzzy_match', 'verification_sweep', 'dynamic_product_extractor'],
        required: true
    },
    status: {
        type: String,
        enum: ['active', 'false_positive'],
        default: 'active'
    }
}, { timestamps: true });

DetectionSchema.index({ sanitizedDocumentId: 1, entityType: 1 });

module.exports = (db) => db.models.Detection || db.model('Detection', DetectionSchema);
