/**
 * =============================================================================
 * Assessment Model - MongoDB Schema
 * =============================================================================
 * 
 * Represents an assessment instance - when a questionnaire is sent to a vendor.
 * Tracks the entire workflow from creation to completion.
 * 
 * Workflow Status:
 * 1. Draft - Assessment created but not sent
 * 2. Sent - Sent to vendor, awaiting response
 * 3. In Progress - Vendor has started responding
 * 4. Submitted - Vendor has submitted responses
 * 5. Under Review - Internal team reviewing
 * 6. Approved - Assessment passed
 * 7. Rejected - Assessment failed
 * 8. Closed - Assessment completed and archived
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Response Sub-Schema (vendor's answers)
// =============================================================================
const ResponseSchema = new mongoose.Schema({
    // Reference to question ID in the questionnaire
    questionId: {
        type: String,
        required: true
    },

    // The answer provided
    answer: {
        type: mongoose.Schema.Types.Mixed,  // Can be string, array, number, etc.
        default: null
    },

    // File attachments for this answer
    attachments: [{
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedAt: {
            type: Date,
            default: Date.now
        }
    }],

    // Internal comments/notes on this response
    internalComments: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        comment: String,
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    // Follow-up questions from assessor to vendor
    followUpQuestions: [{
        question: String,
        askedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        askedAt: {
            type: Date,
            default: Date.now
        },
        response: String,
        respondedAt: Date
    }],

    // Response status
    status: {
        type: String,
        enum: ['Pending', 'Answered', 'Needs Clarification', 'Accepted', 'Flagged'],
        default: 'Pending'
    },

    // Score for this response (for risk calculation)
    score: {
        type: Number,
        default: null
    },

    // Last updated timestamp
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, { _id: true });

// =============================================================================
// Assessment Schema Definition
// =============================================================================
const AssessmentSchema = new mongoose.Schema({
    // Vendor being assessed
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        required: [true, 'Vendor ID is required']
    },

    // Questionnaire used for this assessment
    questionnaireId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Questionnaire',
        required: [true, 'Questionnaire ID is required']
    },

    // Assessment name/title
    name: {
        type: String,
        required: [true, 'Assessment name is required'],
        trim: true
    },

    // Type of assessment
    assessmentType: {
        type: String,
        enum: ['Inherent', 'Vendor'],
        default: 'Vendor'
    },

    // Link to related assessment (e.g., Vendor assessment linked to Inherent assessment)
    linkedAssessmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assessment'
    },

    // ID of the user or system process that triggered this assessment
    triggeredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Current status in the workflow
    status: {
        type: String,
        enum: [
            'Draft',
            'Sent',
            'In Progress',
            'Submitted',
            'Under Review',
            'Approved',
            'Rejected',
            'Completed',
            'Pending Approval', // Assessor submitted, waiting for Admin
            'Closed'
        ],
        default: 'Draft'
    },

    // Micro-stage tracking (Unified Flow)
    current_stage: {
        type: String,
        enum: [
            'Inherent Risk',
            'Vendor Questionnaire',
            'Review',
            'Complete',
            'Findings',
            'Pending Approval',
            'Approved',
            'Rejected'
        ],
        default: 'Inherent Risk'
    },

    // Approval Decision (Explicit)
    approval_decision: {
        type: String,
        enum: ['Approved', 'Approved with Conditions', 'Rejected', null],
        default: null
    },

    approval_notes: String,

    // Reference tracking for unified flow
    inherentQuestionnaireId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Questionnaire'
    },
    vendorQuestionnaireId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Questionnaire'
    },

    // Vendor's responses to questions
    responses: [ResponseSchema],

    // Due date for vendor to complete
    dueDate: {
        type: Date,
        required: [true, 'Due date is required']
    },

    // Reminder settings
    reminderSent: {
        type: Boolean,
        default: false
    },
    lastReminderDate: Date,

    // Business owner who initiated the assessment
    initiatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Initiator is required']
    },

    // Assigned assessor/reviewer
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // User who completed the review (assessor)
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Final approver
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Collaborators (can view and comment)
    collaborators: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],

    // Inherent risk assessment (filled by business owner)
    inherentRisk: {
        tier: {
            type: String,
            enum: ['Critical', 'High', 'Medium', 'Low'],
            default: 'Medium'
        },
        justification: String,
        assessedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        assessedAt: Date
    },

    // Calculated risk score (from responses)
    riskScore: {
        type: Number,
        min: 0,
        max: 100,
        default: null
    },

    // Risk level based on score
    riskLevel: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low', null],
        default: null
    },

    // Final decision
    decision: {
        type: String,
        enum: ['Approve', 'Approve with Conditions', 'Reject', 'Defer', null],
        default: null
    },

    // Decision notes
    decisionNotes: {
        type: String,
        maxlength: [5000, 'Decision notes cannot exceed 5000 characters']
    },

    // Key dates
    sentDate: Date,
    startedDate: Date,
    submittedDate: Date,
    reviewStartedDate: Date,
    completedDate: Date,

    // Uploaded documents (general documents for the assessment)
    documents: [{
        name: String,
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        uploadedAt: {
            type: Date,
            default: Date.now
        }
    }],

    // Notes/comments history
    notes: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        note: String,
        isInternal: {
            type: Boolean,
            default: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    // Custom attributes (defined via Attribute Manager)
    customAttributes: {
        type: Map,
        of: mongoose.Schema.Types.Mixed,
        default: new Map()
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
AssessmentSchema.index({ status: 1 });
AssessmentSchema.index({ vendorId: 1 });
AssessmentSchema.index({ dueDate: 1 });
AssessmentSchema.index({ assignedTo: 1, status: 1 });

// =============================================================================
// Virtual Properties
// =============================================================================

// Get progress percentage
AssessmentSchema.virtual('progress').get(function () {
    if (!this.responses || this.responses.length === 0) return 0;
    const answered = this.responses.filter(r => r.status !== 'Pending').length;
    return Math.round((answered / this.responses.length) * 100);
});

// Check if overdue
AssessmentSchema.virtual('isOverdue').get(function () {
    if (!this.dueDate) return false;
    return new Date() > this.dueDate &&
        !['Approved', 'Rejected', 'Closed'].includes(this.status);
});

// Enable virtuals
AssessmentSchema.set('toJSON', { virtuals: true });
AssessmentSchema.set('toObject', { virtuals: true });

// =============================================================================
// Instance Methods
// =============================================================================

/**
 * Calculate risk score based on responses
 */
// Load mathjs for safe evaluation
let math;
try {
    math = require('mathjs');
} catch (e) {
    console.warn('mathjs not found, falling back to simple evaluation');
}

/**
 * Calculate risk score based on responses AND Tenant Config Formula
 */
AssessmentSchema.methods.calculateRiskScore = async function () {
    // FIX: Use this.constructor.db to get the generic specific for this tenant
    const db = this.constructor.db;
    const Questionnaire = db.model('Questionnaire');
    const Assessment = db.model('Assessment');

    // Robustly get TenantConfig model
    let TenantConfig;
    try {
        TenantConfig = db.model('TenantConfig');
    } catch (e) {
        // Fallback for testing environments
        try {
            const TenantConfigSchema = require('./TenantConfig');
            TenantConfig = db.model('TenantConfig', TenantConfigSchema);
        } catch (err) { }
    }

    // Fetch dependencies
    const [questionnaire, tenantConfig] = await Promise.all([
        Questionnaire.findById(this.questionnaireId),
        TenantConfig ? TenantConfig.findOne({}) : null
    ]);

    if (!questionnaire) return null;

    // --- STEP 1: CALCULATE STANDARD QUESTIONNAIRE SCORE (Base Metric) ---
    let totalScore = 0;
    let totalWeight = 0;

    for (const response of this.responses) {
        const question = questionnaire.questions.find(q => q.questionId === response.questionId);
        // Default isScored to true
        const isScored = question && question.isScored !== undefined ? question.isScored : true;

        if (!question || !isScored || response.score === null || response.score === undefined) continue;

        const weight = question.weight || 1;
        totalScore += response.score * weight;
        totalWeight += weight;
    }

    // Result: 0 to 5
    const questionnaireScore = totalWeight > 0 ? (totalScore / totalWeight) : 0;
    this.riskScore = Math.round(questionnaireScore * 100) / 100; // Default value

    // --- STEP 2: LOAD & RESOLVE FORMULA ---
    // If no config or formulas, we stick with the standard score calculated above.
    if (!tenantConfig || !tenantConfig.riskFormulas || tenantConfig.riskFormulas.length === 0) {
        // Fallback Mapping
        this.riskLevel = this.mapScoreToLevel(this.riskScore);
        return this.riskScore;
    }

    // Find Active Formula
    let selectedFormula = null;
    if (questionnaire.scoringConfig?.formulaId) {
        selectedFormula = tenantConfig.riskFormulas.find(f => f._id.toString() === questionnaire.scoringConfig.formulaId);
    }
    if (!selectedFormula) {
        selectedFormula = tenantConfig.riskFormulas.find(f => f.isDefault) || tenantConfig.riskFormulas[0];
    }

    // If formula type is NOT Custom, use standard logic or simple weighted average
    if (selectedFormula.type !== 'Custom' || !selectedFormula.expression) {
        // Just use the calculated questionnaire score and map to ranges
        this.riskScore = Math.round(questionnaireScore * 100) / 100;
        this.riskLevel = this.mapScoreToLevel(this.riskScore, selectedFormula);
        return this.riskScore;
    }

    // --- STEP 3: PREPARE VARIABLES FOR CUSTOM FORMULA ---
    const variables = {
        'QuestionnaireScore': questionnaireScore,
        'TotalInherent': 0 // Default
    };

    // Need Inherent Risk Context?
    // If formula uses "TotalInherent" or "Q..." variables
    const usesInherent = selectedFormula.expression.includes('TotalInherent') || selectedFormula.expression.includes('[Q');

    if (usesInherent && this.vendorId) {
        // Find latest COMPLETED Inherent Risk Assessment for this vendor
        const inherentAssessment = await Assessment.findOne({
            vendorId: this.vendorId,
            assessmentType: 'Inherent',
            status: { $in: ['Completed', 'Approved', 'Closed'] }
        }).sort({ createdAt: -1 });

        if (inherentAssessment) {
            variables['TotalInherent'] = inherentAssessment.riskScore || 0;

            // Calculate Sum of all Inherent Scores (Sum(Inherent Score))
            // Each question has a score 0-5, unanswered = 0
            let sumInherentScore = 0;

            // Map Individual Questions if needed (e.g. Q1, Q2)
            // Need the questionnaire to get Question IDs vs Text/Weights
            if (inherentAssessment.responses) {
                const inherentQ = await Questionnaire.findById(inherentAssessment.questionnaireId);
                inherentAssessment.responses.forEach(resp => {
                    // Get the score (0 if unanswered/null)
                    const score = resp.score !== null && resp.score !== undefined ? resp.score : 0;

                    // Add to sum for Sum(Inherent Score) calculation
                    sumInherentScore += score;

                    // Map using the Question ID from the response
                    // In formula builder, they can be inserted as [Q1], [Q2]...
                    variables[resp.questionId] = score;
                });
            }

            // Add SumInherentScore as a variable for formulas like SUM([InherentScore])
            variables['SumInherentScore'] = sumInherentScore;
            variables['InherentScoreSum'] = sumInherentScore; // Alias
        }
    }

    // --- STEP 4: EVALUATE EXPRESSION ---
    try {
        if (math) {
            // Expression e.g. "( [TotalInherent] * 0.4 ) + ( [QuestionnaireScore] * 0.6 )"
            // Replace [VarName] with just VarName for mathjs (cleanup brackets)
            // Or keep brackets if keys match? mathjs handles alphanumeric.
            // Let's perform replacement to ensure safety and matching

            let parsedExpression = selectedFormula.expression;

            // Replace [Variable] with value
            Object.keys(variables).forEach(key => {
                const regex = new RegExp(`\\[${key}\\]`, 'g');
                // Ensure value is a number
                const val = typeof variables[key] === 'number' ? variables[key] : 0;
                parsedExpression = parsedExpression.replace(regex, val.toString());
            });

            // Evaluation
            const result = math.evaluate(parsedExpression);

            // Constrain 0-5
            let finalScore = typeof result === 'number' ? result : 0;
            finalScore = Math.max(0, Math.min(5, finalScore)); // Clamp

            this.riskScore = Math.round(finalScore * 100) / 100;

        } else {
            console.warn('Cannot evaluate formula: MathJS missing.');
            // Fallback
            this.riskScore = Math.round(questionnaireScore * 100) / 100;
        }
    } catch (err) {
        console.error('Formula Evaluation Error', err);
        // Fallback to questionnaire score on error
        this.riskScore = Math.round(questionnaireScore * 100) / 100;
    }

    // --- STEP 5: MAP TO RISK LEVEL ---
    this.riskLevel = this.mapScoreToLevel(this.riskScore, selectedFormula);

    return this.riskScore;
};

// Helper to map score to level
AssessmentSchema.methods.mapScoreToLevel = function (score, formula = null) {
    const lookupScore = Math.round(score); // Round to integer for matching

    // 1. Try Formula Ranges
    if (formula && formula.ranges && formula.ranges.length > 0) {
        const match = formula.ranges.find(r => lookupScore >= r.min && lookupScore <= r.max);
        if (match) return match.label;
    }

    // 2. Default System Ranges (Quantitative)
    if (lookupScore >= 5) return 'Critical'; // Handle edge case
    if (score >= 4.5) return 'Critical';
    if (score >= 3.5) return 'Very High';
    if (score >= 2.5) return 'High';
    if (score >= 1.5) return 'Medium';
    return 'Low';
};

module.exports = mongoose.model('Assessment', AssessmentSchema);
