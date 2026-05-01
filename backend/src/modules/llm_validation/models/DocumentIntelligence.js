/**
 * =============================================================================
 * DocumentIntelligence Model (Evidence Intelligence)
 * =============================================================================
 *
 * Stores extracted findings, contradictions, and evidence score per document.
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const ExtractedFindingSchema = new mongoose.Schema({
    controlId: { type: String, default: null },
    controlObjective: { type: String, default: null },
    result: {
        type: String,
        enum: ['no_exceptions', 'exception_noted', 'not_tested', 'qualified'],
        required: true
    },
    description: { type: String, required: true },
    managementResponse: { type: String, default: null },
    evidenceQuote: { type: String, default: null },
    severity: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low', 'Info'],
        default: 'Info'
    }
}, { _id: true });

const ContradictionSchema = new mongoose.Schema({
    questionId: { type: String, required: true },
    questionText: { type: String, required: true },
    vendorClaim: { type: String, required: true },
    evidenceReality: { type: String, required: true },
    vendorQuote: { type: String, default: null },
    evidenceQuote: { type: String, default: null },
    severity: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low'],
        required: true
    },
    category: {
        type: String,
        enum: ['direct_contradiction', 'scope_mismatch', 'temporal_gap', 'partial_implementation', 'missing_evidence'],
        required: true
    },
    suggestedFollowUp: { type: String, default: null },
    status: {
        type: String,
        enum: ['open', 'acknowledged', 'resolved', 'dismissed'],
        default: 'open'
    },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: null }
}, { _id: true });

const DocumentMetaSchema = new mongoose.Schema({
    documentType: {
        type: String,
        enum: ['soc2_type1', 'soc2_type2', 'iso27001', 'pentest', 'policy', 'hipaa', 'pci_dss', 'other'],
        default: 'other'
    },
    auditorFirm: { type: String, default: null },
    auditPeriodStart: { type: Date, default: null },
    auditPeriodEnd: { type: Date, default: null },
    opinionType: {
        type: String,
        enum: ['unqualified', 'qualified', 'adverse', 'disclaimer', null],
        default: null
    },
    subserviceOrganizations: [{
        name: { type: String },
        method: { type: String, enum: ['carve_in', 'carve_out'] }
    }],
    trustServiceCategories: [{ type: String }],
    totalControlsTested: { type: Number, default: null },
    totalExceptions: { type: Number, default: null }
}, { _id: false });

const DocumentIntelligenceSchema = new mongoose.Schema({
    sanitizedDocumentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SanitizedDocument',
        required: true,
        index: true
    },
    assessmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assessment',
        required: true,
        index: true
    },
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: ['extracting', 'extracted', 'detecting_contradictions', 'completed', 'failed'],
        default: 'extracting'
    },
    documentMeta: { type: DocumentMetaSchema, default: {} },
    findings: [ExtractedFindingSchema],
    contradictions: [ContradictionSchema],
    evidenceScore: {
        score: { type: Number, min: 0, max: 100, default: null },
        breakdown: {
            documentFreshness: { type: Number, min: 0, max: 100, default: 0 },
            documentCompleteness: { type: Number, min: 0, max: 100, default: 0 },
            contradictionPenalty: { type: Number, min: 0, max: 100, default: 0 },
            evidenceCoverage: { type: Number, min: 0, max: 100, default: 0 }
        }
    },
    cost: {
        inputTokens: { type: Number, default: 0 },
        outputTokens: { type: Number, default: 0 },
        estimatedUsd: { type: Number, default: 0 }
    },
    extractedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    error: { type: String, default: null },
    completedAt: { type: Date, default: null }
}, { timestamps: true });

DocumentIntelligenceSchema.index({ vendorId: 1, createdAt: -1 });
DocumentIntelligenceSchema.index({ assessmentId: 1, createdAt: -1 });

module.exports = (db) => db.models.DocumentIntelligence || db.model('DocumentIntelligence', DocumentIntelligenceSchema);
