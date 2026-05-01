/**
 * =============================================================================
 * Questionnaire Model - MongoDB Schema
 * =============================================================================
 * 
 * Factory function to register Questionnaire model on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
    questionId: { type: String, required: true },
    text: { type: String, required: true, maxlength: 2000 },
    type: { type: String, enum: ['Yes/No', 'Yes/No/NA', 'Single-Select', 'Multiple-Select', 'Free Text', 'Text', 'Numeric', 'Date', 'File Upload'], required: true },
    options: [{ value: String, label: String, score: Number, riskLevelId: String }],
    isRequired: { type: Boolean, default: true },
    isScored: { type: Boolean, default: true },
    helpText: { type: String, maxlength: 500 },
    category: { type: String, default: 'General' },
    securityDomainId: { type: mongoose.Schema.Types.ObjectId, ref: 'SecurityDomain', default: null },
    weight: { type: Number, default: 1, min: 0, max: 10 },
    conditionalLogic: { triggerQuestionId: String, triggerOperator: { type: String, enum: ['equals', 'not_equals', 'contains'], default: 'equals' }, triggerValue: String },
    order: { type: Number, default: 0 }
}, { _id: true });

const QuestionnaireSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 2000 },
    type: { type: String, enum: ['SIG Lite', 'SIG Core', 'ISO 27001', 'CAIQ Lite', 'Security Assessment', 'Privacy Assessment', 'Compliance Review', 'Due Diligence', 'Custom', 'Standard', 'Offboard', 'Inherent', 'Vendor', 'Offboarded'], default: 'Custom' },
    scoringConfig: { modelId: String, scoringMode: { type: String, enum: ['Quantitative', 'Qualitative'], default: 'Quantitative' }, formulaId: String },
    usageType: { type: String, enum: ['Inherent', 'Vendor', 'Offboard'], default: 'Vendor' },
    version: { type: String, default: '1.0' },
    questions: [QuestionSchema],
    categories: [{ name: String, description: String, order: Number }],
    triggerRules: [{ id: String, name: String, vendorQuestionnaireId: String, conditions: [{ questionId: String, operator: String, value: mongoose.Schema.Types.Mixed }], logicalOperator: { type: String, enum: ['AND', 'OR'], default: 'AND' } }],
    estimatedTime: { type: Number, default: 30 },
    isTemplate: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// Indexes
QuestionnaireSchema.index({ title: 1 });
QuestionnaireSchema.index({ type: 1 });
QuestionnaireSchema.index({ isTemplate: 1 });

// Methods
QuestionnaireSchema.methods.getQuestion = function (questionId) {
    return this.questions.find(q => q.questionId === questionId);
};

QuestionnaireSchema.methods.getQuestionsByCategory = function (category) {
    return this.questions.filter(q => q.category === category);
};

// Factory Export
const QuestionnaireFactory = (connection) => {
    if (connection.models.Questionnaire) {
        return connection.models.Questionnaire;
    }
    return connection.model('Questionnaire', QuestionnaireSchema);
};

QuestionnaireFactory.schema = QuestionnaireSchema;

module.exports = QuestionnaireFactory;
