/**
 * =============================================================================
 * Questionnaire Model - MongoDB Schema
 * =============================================================================
 * 
 * Represents a questionnaire template used for vendor assessments.
 * Questionnaires contain multiple questions of various types with optional
 * conditional logic (skip logic).
 * 
 * Question Types:
 * - Yes/No (Binary): Simple true/false
 * - Single-Select: Choose one from list
 * - Multiple-Select: Choose multiple from list
 * - Free Text: Open-ended answer
 * - Numeric: Number input
 * - Date: Date picker
 * - File Upload: Document attachment
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Question Sub-Schema (embedded in Questionnaire)
// =============================================================================
const QuestionSchema = new mongoose.Schema({
    // Question identifier within the questionnaire
    questionId: {
        type: String,
        required: true
    },

    // Question text
    text: {
        type: String,
        required: [true, 'Question text is required'],
        maxlength: [2000, 'Question text cannot exceed 2000 characters']
    },

    // Question type
    type: {
        type: String,
        enum: [
            'Yes/No',
            'Yes/No/NA',
            'Single-Select',
            'Multiple-Select',
            'Free Text',
            'Numeric',
            'Date',
            'File Upload'
        ],
        required: [true, 'Question type is required']
    },

    // Options for Single-Select and Multiple-Select types
    options: [{
        value: String,
        label: String,
        score: Number,  // Numeric score for Quantitative
        riskLevelId: String // ID of the Risk Level from TenantConfig (for Qualitative)
    }],

    // Is this question required?
    isRequired: {
        type: Boolean,
        default: true
    },

    // Should this question be included in the risk score?
    isScored: {
        type: Boolean,
        default: true
    },

    // Help text/tooltip for the question
    helpText: {
        type: String,
        maxlength: [500, 'Help text cannot exceed 500 characters']
    },

    // Category/Section this question belongs to
    category: {
        type: String,
        default: 'General'
    },

    // Weight for risk scoring (higher = more important)
    weight: {
        type: Number,
        default: 1,
        min: 0,
        max: 10
    },

    // Conditional logic - show this question only if condition is met
    // Example: Show only if Q1 answer is "Yes"
    // Conditional logic - show this question only if condition is met
    conditionalLogic: {
        triggerQuestionId: String,  // ID of the question that triggers this
        triggerOperator: {
            type: String,
            enum: ['equals', 'not_equals', 'contains'],
            default: 'equals'
        },
        triggerValue: String       // Value that triggers visibility
    },

    // Order/position in the questionnaire
    order: {
        type: Number,
        default: 0
    }
}, { _id: true });

// =============================================================================
// Questionnaire Schema Definition
// =============================================================================
const QuestionnaireSchema = new mongoose.Schema({
    // Questionnaire title
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },

    // Description/purpose of this questionnaire
    description: {
        type: String,
        maxlength: [2000, 'Description cannot exceed 2000 characters']
    },

    // Questionnaire type/category
    type: {
        type: String,
        enum: [
            'SIG Lite',
            'SIG Core',
            'ISO 27001',
            'CAIQ Lite',
            'Security Assessment',
            'Privacy Assessment',
            'Compliance Review',
            'Due Diligence',
            'Custom',
            'Standard'
        ],
        default: 'Custom'
    },

    // Scoring Configuration for this Questionnaire
    scoringConfig: {
        // Reference to a configured Scoring Model in TenantConfig
        modelId: String,

        // Mode snapshot
        scoringMode: {
            type: String,
            enum: ['Quantitative', 'Qualitative'],
            default: 'Quantitative'
        },

        // Formula to use
        formulaId: String
    },

    // Usage Type: Is this for Internal (Inherent Risk) or External (Vendor) use?
    usageType: {
        type: String,
        enum: ['Inherent', 'Vendor'],
        default: 'Vendor'
    },

    // Version number (for template versioning)
    version: {
        type: String,
        default: '1.0'
    },

    // Questions array
    questions: [QuestionSchema],

    // Categories/sections in this questionnaire
    categories: [{
        name: String,
        description: String,
        order: Number
    }],

    // Logic Rules for triggering other questionnaires (Inherent Risk Logic)
    triggerRules: [{
        id: String,
        name: String,
        vendorQuestionnaireId: String,
        conditions: [{
            questionId: String,
            operator: String,
            value: mongoose.Schema.Types.Mixed // Can be string, number, etc.
        }],
        logicalOperator: {
            type: String,
            enum: ['AND', 'OR'],
            default: 'AND'
        }
    }],

    // Estimated time to complete (in minutes)
    estimatedTime: {
        type: Number,
        default: 30
    },

    // Is this a template (reusable)?
    isTemplate: {
        type: Boolean,
        default: true
    },

    // Is questionnaire active/published?
    isActive: {
        type: Boolean,
        default: true
    },

    // Is this the default questionnaire for its usageType? (Inherent or Vendor)
    isDefault: {
        type: Boolean,
        default: false
    },

    // Created by user
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Last modified by user
    lastModifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
QuestionnaireSchema.index({ title: 1 });
QuestionnaireSchema.index({ type: 1 });
QuestionnaireSchema.index({ isTemplate: 1 });

// =============================================================================
// Instance Methods
// =============================================================================

/**
 * Get question by ID
 * @param {string} questionId - Question identifier
 * @returns {Object} - Question object or null
 */
QuestionnaireSchema.methods.getQuestion = function (questionId) {
    return this.questions.find(q => q.questionId === questionId);
};

/**
 * Get questions by category
 * @param {string} category - Category name
 * @returns {Array} - Array of questions in that category
 */
QuestionnaireSchema.methods.getQuestionsByCategory = function (category) {
    return this.questions.filter(q => q.category === category);
};

module.exports = mongoose.model('Questionnaire', QuestionnaireSchema);
