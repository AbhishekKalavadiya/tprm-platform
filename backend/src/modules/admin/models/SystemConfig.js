/**
 * =============================================================================
 * System Config Model (Master Database)
 * =============================================================================
 * Stores global configuration for the platform, such as API Keys
 * for the Continuous Monitoring connectors.
 */

const mongoose = require('mongoose');

const SystemConfigSchema = new mongoose.Schema({
    // Config Key (e.g., 'CM_API_KEYS')
    key: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    // Config Value (Stored as a Map for flexibility)
    value: {
        type: Map,
        of: String, // Encrypted values or plain text depending on implementation
        default: {}
    },

    // Metadata
    description: String,
    updatedBy: { type: String } // User ID or Email
}, {
    timestamps: true
});

module.exports = SystemConfigSchema;
