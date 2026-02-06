const mongoose = require('mongoose');

const CMConnectorFieldSchema = new mongoose.Schema({
    connectorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMConnector',
        required: true
    },

    // Field key (e.g. 'api_key', 'username')
    key: {
        type: String,
        required: true,
        trim: true
    },

    // Display label
    label: {
        type: String,
        required: true
    },

    // Field type
    type: {
        type: String,
        enum: ['text', 'password', 'number', 'boolean', 'select', 'multiselect'],
        required: true
    },

    // Validation
    required: {
        type: Boolean,
        default: false
    },

    // UI helpers
    placeholder: String,
    description: String,

    // For 'select' types
    options: [{
        label: String,
        value: String
    }]
}, {
    timestamps: true
});

// Compound index to ensure keys are unique per connector
CMConnectorFieldSchema.index({ connectorId: 1, key: 1 }, { unique: true });

module.exports = CMConnectorFieldSchema;
