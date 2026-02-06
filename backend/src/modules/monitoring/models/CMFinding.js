/**
 * =============================================================================
 * CM Finding Model (Per-Tenant Database)
 * =============================================================================
 * Stores security findings for monitored vendors.
 */

const mongoose = require('mongoose');

const CMFindingSchema = new mongoose.Schema({
    // Reference to CM vendor
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMVendor',
        required: true
    },

    // Finding type
    type: {
        type: String,
        enum: ['TECHNICAL', 'BREACH', 'NEWS_EVENT', 'VULNERABILITY', 'EXPOSURE', 'ASSET_DISCOVERY', 'SUPPLY_CHAIN'],
        required: true
    },

    // Event category (for NEWS_EVENT type)
    eventCategory: {
        type: String,
        enum: ['BREACH', 'RANSOMWARE', 'LAWSUIT', 'FINANCIAL', 'REGULATORY', 'OTHER']
    },

    // Severity
    severity: {
        type: String,
        enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
        required: true
    },

    // Finding details
    title: {
        type: String,
        required: true
    },

    description: {
        type: String
    },

    // Evidence reference
    evidenceRef: {
        type: String  // S3 key or URL to evidence
    },

    // Source information
    source: {
        connectorId: String,
        sourceName: String,
        sourceUrl: String,
        confidence: {
            type: Number,
            min: 0,
            max: 1,
            default: 0.5
        }
    },

    // Risk scoring
    scoreImpact: {
        type: Number,
        default: 0
    },

    // Technical details (flexible storage for connector-specific data)
    technicalDetails: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },

    // Compliance Mappings (NIST, ISO, SOC2)
    complianceTags: {
        type: [String],
        default: []
    },

    // Finding status
    status: {
        type: String,
        enum: ['OPEN', 'RESOLVED', 'SUPPRESSED', 'FALSE_POSITIVE'],
        default: 'OPEN'
    },

    resolvedAt: Date,
    resolvedBy: mongoose.Schema.Types.ObjectId,

    // Timestamps
    observedAt: {
        type: Date,
        required: true
    },

    firstSeenAt: {
        type: Date,
        default: Date.now
    },

    lastSeenAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Indexes
CMFindingSchema.index({ vendorId: 1, status: 1 });
CMFindingSchema.index({ severity: 1, status: 1 });
CMFindingSchema.index({ observedAt: -1 });
CMFindingSchema.index({ type: 1 });

const CMFindingFactory = (connection) => {
    if (connection.models.CMFinding) {
        return connection.models.CMFinding;
    }
    return connection.model('CMFinding', CMFindingSchema);
};

CMFindingFactory.schema = CMFindingSchema;

module.exports = CMFindingFactory;
