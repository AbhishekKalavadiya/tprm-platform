/**
 * =============================================================================
 * CM Score History Model (Per-Tenant Database)
 * =============================================================================
 * Tracks the risk score of a vendor over time.
 */

const mongoose = require('mongoose');

const CMScoreHistorySchema = new mongoose.Schema({
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMVendor',
        required: true
    },

    score: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },

    // Optional breakdown of why the score is what it is
    breakdown: {
        technical: Number,
        breach: Number,
        news: Number
    },

    recordedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: false // recordedAt is sufficient
});

// Index for efficient querying of history
CMScoreHistorySchema.index({ vendorId: 1, recordedAt: 1 });

const CMScoreHistoryFactory = (connection) => {
    if (connection.models.CMScoreHistory) {
        return connection.models.CMScoreHistory;
    }
    return connection.model('CMScoreHistory', CMScoreHistorySchema);
};

CMScoreHistoryFactory.schema = CMScoreHistorySchema;

module.exports = CMScoreHistoryFactory;
