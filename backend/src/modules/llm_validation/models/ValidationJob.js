/**
 * =============================================================================
 * ValidationJob Model (LLM Validation Module)
 * =============================================================================
 *
 * Tracks a single LLM validation run against an assessment.
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const ValidationJobSchema = new mongoose.Schema({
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
    sanitizedDocumentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SanitizedDocument',
        default: null
    },
    status: {
        type: String,
        enum: [
            'pending',
            'sanitizing',
            'awaiting_approval',
            'running',
            'completed',
            'completed_partial',
            'failed',
            'aborted_budget'
        ],
        default: 'pending',
        required: true,
        index: true
    },
    progress: {
        questionsTotal: { type: Number, default: 0 },
        questionsDone: { type: Number, default: 0 }
    },
    cost: {
        inputTokens: { type: Number, default: 0 },
        outputTokens: { type: Number, default: 0 },
        estimatedUsd: { type: Number, default: 0 },
        budgetCapUsd: { type: Number, default: 1.0 }
    },
    suggestionsCreated: { type: Number, default: 0 },
    suggestionsDropped: { type: Number, default: 0 },
    error: { type: String, default: null },
    assessmentStatusAtStart: { type: String, default: null },
    startedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    completedAt: { type: Date, default: null }
}, { timestamps: true });

// Compound index for concurrency checks
ValidationJobSchema.index({ assessmentId: 1, status: 1 });

module.exports = (db) => db.models.ValidationJob || db.model('ValidationJob', ValidationJobSchema);
