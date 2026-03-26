/**
 * =============================================================================
 * RiskType Model (Risk Management Module)
 * =============================================================================
 * 
 * High-level risk type classification (e.g., Cybersecurity, Compliance, Operational).
 * Tenant-configurable with default types seeded on tenant creation.
 */

const mongoose = require('mongoose');

const RiskTypeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Risk type name is required'],
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        maxlength: 500
    },
    colorCode: {
        type: String,
        default: '#6B7280' // Default gray
    },
    icon: {
        type: String,
        default: 'shield' // Lucide icon name
    },
    sortOrder: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    isDefault: {
        type: Boolean,
        default: false
    } // System-provided types that can't be deleted
}, { timestamps: true });

// Indexes
RiskTypeSchema.index({ name: 1 });
RiskTypeSchema.index({ sortOrder: 1 });

// Virtuals - Categories under this type
RiskTypeSchema.virtual('categories', {
    ref: 'RiskCategory',
    localField: '_id',
    foreignField: 'riskTypeId'
});

RiskTypeSchema.set('toJSON', { virtuals: true });
RiskTypeSchema.set('toObject', { virtuals: true });

// Factory Export
const RiskTypeFactory = (connection) => {
    if (connection.models.RiskType) {
        return connection.models.RiskType;
    }
    return connection.model('RiskType', RiskTypeSchema);
};

RiskTypeFactory.schema = RiskTypeSchema;

module.exports = RiskTypeFactory;
