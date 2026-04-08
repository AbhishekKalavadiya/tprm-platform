/**
 * =============================================================================
 * RemediationTemplate Model
 * =============================================================================
 * Reusable remediation templates for common risk types.
 */
const mongoose = require('mongoose');

const RemediationTemplateSchema = new mongoose.Schema({
    templateId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 1000 },

    riskTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'RiskType' },
    riskCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'RiskCategory' },
    applicableFrameworks: [{ type: String, trim: true }],
    riskLevels: [{ type: String, enum: ['Critical', 'High', 'Medium', 'Low'] }],

    remediationSteps: [{
        stepNumber: { type: Number, required: true },
        title: { type: String, required: true, maxlength: 200 },
        description: { type: String, required: true, maxlength: 2000 },
        estimatedEffort: { type: String, maxlength: 100 },
        responsibilities: [{ type: String, trim: true }]
    }],

    requiredEvidence: [{
        type: {
            type: String,
            required: true,
            enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
        },
        description: { type: String, required: true, maxlength: 500 },
        examples: [{ type: String, maxlength: 200 }]
    }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true, index: true },
    usageCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date }
}, { timestamps: true });

RemediationTemplateSchema.index({ isActive: 1, riskTypeId: 1 });
RemediationTemplateSchema.index({ riskCategoryId: 1 });

RemediationTemplateSchema.statics.generateTemplateId = async function () {
    const count = await this.countDocuments();
    return `RT-${String(count + 1).padStart(4, '0')}`;
};

const RemediationTemplateFactory = (connection) => {
    if (connection.models.RemediationTemplate) {
        return connection.models.RemediationTemplate;
    }
    return connection.model('RemediationTemplate', RemediationTemplateSchema);
};

RemediationTemplateFactory.schema = RemediationTemplateSchema;

module.exports = RemediationTemplateFactory;
