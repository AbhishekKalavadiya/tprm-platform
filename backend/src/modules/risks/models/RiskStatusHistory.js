/**
 * =============================================================================
 * RiskStatusHistory Model (Risk Management Module)
 * =============================================================================
 * 
 * Audit trail of all status changes for a risk.
 * Powers the risk flow visualization on the Risk Detail page.
 */

const mongoose = require('mongoose');

const RiskStatusHistorySchema = new mongoose.Schema({
    riskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Risk',
        required: [true, 'Risk is required'],
        index: true
    },
    fromStatus: {
        type: String,
        required: true
    },
    toStatus: {
        type: String,
        required: true
    },
    fromApprovalStatus: {
        type: String
    },
    toApprovalStatus: {
        type: String
    },
    changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    reason: {
        type: String,
        maxlength: 2000
    },
    changeType: {
        type: String,
        enum: ['status_change', 'approval_change', 'acceptance', 'rejection', 'validation', 'response'],
        default: 'status_change'
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed
    } // Additional data about the change
}, { timestamps: true });

// Indexes
RiskStatusHistorySchema.index({ riskId: 1, createdAt: 1 });
RiskStatusHistorySchema.index({ changedBy: 1 });

// Virtuals
RiskStatusHistorySchema.virtual('user', {
    ref: 'User',
    localField: 'changedBy',
    foreignField: '_id',
    justOne: true
});

RiskStatusHistorySchema.set('toJSON', { virtuals: true });
RiskStatusHistorySchema.set('toObject', { virtuals: true });

// Factory Export
const RiskStatusHistoryFactory = (connection) => {
    if (connection.models.RiskStatusHistory) {
        return connection.models.RiskStatusHistory;
    }
    return connection.model('RiskStatusHistory', RiskStatusHistorySchema);
};

RiskStatusHistoryFactory.schema = RiskStatusHistorySchema;

module.exports = RiskStatusHistoryFactory;
