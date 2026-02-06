const mongoose = require('mongoose');

const CMTenantConnectorSchema = new mongoose.Schema({
    // The tenant who enabled this
    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tenant', // Assuming you have a Tenant model, or just store ID
        required: true
    },

    // The global connector definition being used
    connectorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMConnector',
        required: true
    },

    // Is it currently running?
    status: {
        type: String,
        enum: ['ACTIVE', 'PAUSED', 'ERROR'],
        default: 'ACTIVE'
    },

    // Tenant-provided configuration (matches CMConnectorField keys)
    // Example: { "api_key": "12345", "scan_depth": "deep" }
    config: {
        type: Map,
        of: String, // or Mixed if needed
        default: {}
    },

    // Last time it ran for this tenant
    lastRunAt: Date,
    lastRunStatus: String, // 'SUCCESS', 'FAILURE'
    lastRunMessage: String

}, {
    timestamps: true
});

// Ensure a tenant can only enable a connector once
CMTenantConnectorSchema.index({ tenantId: 1, connectorId: 1 }, { unique: true });

module.exports = CMTenantConnectorSchema;
