/**
 * =============================================================================
 * RiskComment Model (Risk Management Module)
 * =============================================================================
 * 
 * Comments and notes on risks. Supports internal (client-only) and public (visible to vendor) comments.
 */

const mongoose = require('mongoose');

const RiskCommentSchema = new mongoose.Schema({
    riskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Risk',
        required: [true, 'Risk is required'],
        index: true
    },
    comment: {
        type: String,
        required: [true, 'Comment is required'],
        maxlength: 10000
    },
    isInternal: {
        type: Boolean,
        default: true,
        index: true
    }, // Internal comments not visible to vendor
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    attachments: [{
        fileName: { type: String },
        fileUrl: { type: String },
        fileType: { type: String },
        fileSize: { type: Number },
        uploadedAt: { type: Date, default: Date.now }
    }],
    isEdited: {
        type: Boolean,
        default: false
    },
    editedAt: { type: Date },
    isDeleted: {
        type: Boolean,
        default: false,
        index: true
    }
}, { timestamps: true });

// Indexes
RiskCommentSchema.index({ riskId: 1, createdAt: -1 });
RiskCommentSchema.index({ riskId: 1, isInternal: 1 });

// Virtuals
RiskCommentSchema.virtual('author', {
    ref: 'User',
    localField: 'createdBy',
    foreignField: '_id',
    justOne: true
});

RiskCommentSchema.set('toJSON', { virtuals: true });
RiskCommentSchema.set('toObject', { virtuals: true });

// Factory Export
const RiskCommentFactory = (connection) => {
    if (connection.models.RiskComment) {
        return connection.models.RiskComment;
    }
    return connection.model('RiskComment', RiskCommentSchema);
};

RiskCommentFactory.schema = RiskCommentSchema;

module.exports = RiskCommentFactory;
