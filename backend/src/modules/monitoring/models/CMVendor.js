/**
 * =============================================================================
 * CM Vendor Model (Per-Tenant Database)
 * =============================================================================
 * Stores vendor information for Continuous Monitoring.
 * Each tenant has their own isolated vendor list in their tenant database.
 */

const mongoose = require('mongoose');

const CMVendorSchema = new mongoose.Schema({
    // Vendor name
    name: {
        type: String,
        required: [true, 'Vendor name is required'],
        trim: true,
        maxlength: [200, 'Vendor name cannot exceed 200 characters']
    },

    // Primary domain (required for CM)
    primaryDomain: {
        type: String,
        required: [true, 'Primary domain is required'],
        trim: true,
        lowercase: true
    },

    // Auto-discovered assets
    discoveredDomains: [{
        domain: String,
        discoveredAt: Date
    }],

    discoveredIps: [{
        ip: String,
        asn: String,
        discoveredAt: Date
    }],

    // Vendor metadata
    description: {
        type: String,
        maxlength: [1000, 'Description cannot exceed 1000 characters']
    },

    tags: [String],

    // Monitoring status
    monitoringStatus: {
        type: String,
        enum: ['active', 'paused', 'archived'],
        default: 'active'
    },

    // Current risk score
    currentRiskScore: {
        type: Number,
        default: null
    },

    riskTier: {
        type: String,
        enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
        default: 'LOW'
    },

    lastScoredAt: {
        type: Date,
        default: null
    },

    // Statistics for Dashboard
    stats: {
        lastScan: Date,
        findingsCount: Number,
        assetsDiscovered: Number
    }
}, {
    timestamps: true
});

// Indexes
CMVendorSchema.index({ primaryDomain: 1 });
CMVendorSchema.index({ monitoringStatus: 1 });
CMVendorSchema.index({ createdAt: -1 });

const CMVendorFactory = (connection) => {
    if (connection.models.CMVendor) {
        return connection.models.CMVendor;
    }
    return connection.model('CMVendor', CMVendorSchema);
};

CMVendorFactory.schema = CMVendorSchema;

module.exports = CMVendorFactory;
