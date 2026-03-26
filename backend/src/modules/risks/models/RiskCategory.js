/**
 * =============================================================================
 * RiskCategory Model (Risk Management Module)
 * =============================================================================
 * 
 * Sub-categories under each RiskType (e.g., "Access Control" under "Cybersecurity Risk").
 */

const mongoose = require('mongoose');

const RiskCategorySchema = new mongoose.Schema({
    riskTypeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RiskType',
        required: [true, 'Risk type is required'],
        index: true
    },
    name: {
        type: String,
        required: [true, 'Category name is required'],
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        maxlength: 500
    },
    sortOrder: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    }
}, { timestamps: true });

// Indexes
RiskCategorySchema.index({ riskTypeId: 1, name: 1 });
RiskCategorySchema.index({ sortOrder: 1 });

// Virtuals
RiskCategorySchema.virtual('riskType', {
    ref: 'RiskType',
    localField: 'riskTypeId',
    foreignField: '_id',
    justOne: true
});

RiskCategorySchema.set('toJSON', { virtuals: true });
RiskCategorySchema.set('toObject', { virtuals: true });

// Factory Export
const RiskCategoryFactory = (connection) => {
    if (connection.models.RiskCategory) {
        return connection.models.RiskCategory;
    }
    return connection.model('RiskCategory', RiskCategorySchema);
};

RiskCategoryFactory.schema = RiskCategorySchema;

module.exports = RiskCategoryFactory;
