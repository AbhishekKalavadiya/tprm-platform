const mongoose = require('mongoose');

const CMConnectorSchema = new mongoose.Schema({
    // Unique connector key
    connectorKey: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    // Display name
    name: {
        type: String,
        required: true
    },

    description: {
        type: String
    },

    // Connector type
    type: {
        type: String,
        enum: ['PULL_API', 'STREAM', 'SCRAPER', 'FILE_FEED', 'NEWS_MONITOR'],
        required: true
    },

    // Configuration
    baseUrl: String,
    authType: {
        type: String,
        enum: ['NONE', 'API_KEY', 'OAUTH2', 'BASIC_AUTH']
    },

    // Tier availability
    supportedTiers: [{
        type: String,
        enum: ['starter', 'growth', 'enterprise']
    }],

    // Connector lifecycle status
    status: {
        type: String,
        enum: ['DRAFT', 'CONFIGURED', 'APPROVED', 'ACTIVE', 'DISABLED'],
        default: 'DRAFT'
    },

    // Approval tracking
    approvedBy: mongoose.Schema.Types.ObjectId,
    approvedAt: Date,
    approvalNotes: String,

    // Rate limiting &cost
    rateLimitPerMin: Number,
    estimatedCostPerRun: Number,

    // Metadata
    createdBy: mongoose.Schema.Types.ObjectId,
    lastModifiedBy: mongoose.Schema.Types.ObjectId
}, {
    timestamps: true
});

module.exports = CMConnectorSchema;
