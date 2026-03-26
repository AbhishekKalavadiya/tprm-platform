/**
 * =============================================================================
 * RiskStage Model (Risk Management Module)
 * =============================================================================
 * 
 * Customizable risk lifecycle stages for tenant-specific workflows.
 * Default stages: Identified → Under Assessment → In Remediation → Pending Validation → Resolved/Accepted/Closed
 */

const mongoose = require('mongoose');

const RiskStageSchema = new mongoose.Schema({
    stageName: {
        type: String,
        required: [true, 'Stage name is required'],
        trim: true,
        maxlength: 100
    },
    stageKey: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        index: true
    }, // Machine-readable key (e.g., 'in_remediation')
    description: {
        type: String,
        maxlength: 500
    },
    stageOrder: {
        type: Number,
        required: true,
        index: true
    },
    colorCode: {
        type: String,
        default: '#6B7280'
    },
    icon: {
        type: String,
        default: 'circle'
    },
    isTerminal: {
        type: Boolean,
        default: false
    }, // True for final stages (Resolved, Accepted, Closed)
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    isDefault: {
        type: Boolean,
        default: false
    }, // System-provided stages
    allowedTransitions: [{
        type: String
    }] // Stage keys this stage can transition to
}, { timestamps: true });

// Indexes are already defined inline with 'index: true'

RiskStageSchema.set('toJSON', { virtuals: true });
RiskStageSchema.set('toObject', { virtuals: true });

// Factory Export
const RiskStageFactory = (connection) => {
    if (connection.models.RiskStage) {
        return connection.models.RiskStage;
    }
    return connection.model('RiskStage', RiskStageSchema);
};

RiskStageFactory.schema = RiskStageSchema;

module.exports = RiskStageFactory;
