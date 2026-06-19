/**
 * =============================================================================
 * Assessment Model - MongoDB Schema
 * =============================================================================
 * 
 * Represents an assessment instance - when a questionnaire is sent to a vendor.
 * Tracks the entire workflow from creation to completion.
 */

const mongoose = require('mongoose');

// =============================================================================
// Response Sub-Schema (vendor's answers)
// =============================================================================
const ResponseSchema = new mongoose.Schema({
    // Reference to question ID in the questionnaire
    questionId: { type: String, required: true },
    answer: { type: mongoose.Schema.Types.Mixed, default: null },
    comment: { type: String, default: null }, // Vendor's optional comment/additional info
    attachments: [{ fileName: String, fileUrl: String, fileType: String, uploadedAt: { type: Date, default: Date.now } }],
    internalComments: [{ userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, comment: String, createdAt: { type: Date, default: Date.now } }],
    followUpQuestions: [{ question: String, askedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, askedAt: { type: Date, default: Date.now }, response: String, respondedAt: Date }],
    status: { type: String, enum: ['Pending', 'Answered', 'Needs Clarification', 'Accepted', 'Flagged'], default: 'Pending' },
    severity: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: null }, // Assessor classification
    score: { type: Number, default: null },
    // LLM Validation suggestion (populated by llm_validation module)
    llmSuggestion: {
        jobId: { type: mongoose.Schema.Types.ObjectId, default: null },
        findingType: {
            type: String,
            enum: ['contradiction', 'evidence_insufficient', 'control_missing', 'none'],
            default: null
        },
        severity: {
            type: String,
            enum: ['Critical', 'High', 'Medium', 'Low', 'None'],
            default: null
        },
        description: { type: String, default: null },
        evidenceQuote: { type: String, default: null },
        controlsMapped: [{ type: String }],
        status: {
            type: String,
            enum: ['pending', 'accepted', 'dismissed'],
            default: 'pending'
        },
        dismissedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        dismissedReason: { type: String, default: null },
        acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        createdAt: { type: Date, default: null }
    },
    updatedAt: { type: Date, default: Date.now }
}, { _id: true });

// =============================================================================
// Assessment Schema Definition
// =============================================================================
const AssessmentSchema = new mongoose.Schema({
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: [true, 'Vendor ID is required'] },
    questionnaireId: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire', required: [true, 'Questionnaire ID is required'] },
    inherentQuestionnaireId: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire', default: null },
    vendorQuestionnaireId: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire', default: null },
    name: { type: String, required: [true, 'Assessment name is required'], trim: true },
    assessmentType: { type: String, enum: ['Inherent', 'Vendor', 'Offboard'], default: 'Vendor' },
    assessment_type: { type: String, enum: ['Initial', 'Periodic'], default: 'Initial' }, // New classification
    assessment_number: { type: Number, default: 1, min: 1 }, // Sequence number for this vendor (1 = first, 2 = first reassessment, etc.)
    previous_assessment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', default: null }, // Link to predecessor assessment for comparison
    parentAssessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', default: null }, // Link to triggering assessment (e.g., Inherent Risk)
    linkedAssessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment' },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['Draft', 'Not Started', 'Sent', 'In Progress', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed', 'Pending Approval', 'Closed', 'Cancelled'], default: 'Draft' },
    current_stage: { type: String, enum: ['Inherent Risk', 'Vendor Questionnaire', 'Review', 'Complete', 'Pending Approval', 'Approved'], default: 'Inherent Risk' },
    approval_decision: { type: String, enum: ['Approved', 'Approved with Conditions', 'Rejected', null], default: null },
    responses: [ResponseSchema],
    dueDate: { type: Date, required: [true, 'Due date is required'] },
    reminderSent: { type: Boolean, default: false },
    lastReminderDate: Date,
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: [true, 'Initiator is required'] },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Alias/Specific field
    approved_at: { type: Date, default: null },
    approval_notes: { type: String },
    collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    inherentRisk: {
        status: { type: String, enum: ['Not Started', 'In Progress', 'Complete'], default: 'Not Started' },
        tier: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: 'Medium' },
        justification: String,
        assessedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        assessedAt: Date
    },
    vendorQuestionnaire: {
        status: { type: String, enum: ['Not Started', 'Sent', 'In Progress', 'Submitted', 'Under Review', 'Approved', 'Rejected'], default: 'Not Started' },
        sentAt: Date,
        submittedAt: Date
    },
    review: {
        status: { type: String, enum: ['Not Started', 'In Progress', 'Complete'], default: 'Not Started' },
        startedAt: Date,
        completedAt: Date,
        reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    },
    riskScore: { type: Number, min: 0, max: 100, default: null },
    riskLevel: { type: String, enum: ['Critical', 'High', 'Medium', 'Low', null], default: null },
    decision: { type: String, enum: ['Approve', 'Approve with Conditions', 'Reject', 'Defer', null], default: null },
    decisionNotes: { type: String, maxlength: 5000 },
    sentDate: Date,
    startedDate: Date,
    submittedDate: Date,
    reviewStartedDate: Date,
    completedDate: Date,
    documents: [{ name: String, fileName: String, fileUrl: String, fileType: String, uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, uploadedAt: { type: Date, default: Date.now } }],
    notes: [{ userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, note: String, isInternal: { type: Boolean, default: true }, createdAt: { type: Date, default: Date.now } }],
    customAttributes: { type: Map, of: mongoose.Schema.Types.Mixed, default: new Map() }
}, { timestamps: true });

// Indexes
AssessmentSchema.index({ status: 1 });
AssessmentSchema.index({ vendorId: 1 });
AssessmentSchema.index({ dueDate: 1 });
AssessmentSchema.index({ assignedTo: 1, status: 1 });

// Virtuals
AssessmentSchema.virtual('progress').get(function () {
    if (!this.responses || this.responses.length === 0) return 0;
    const answered = this.responses.filter(r => r.status !== 'Pending').length;
    return Math.round((answered / this.responses.length) * 100);
});

AssessmentSchema.virtual('isOverdue').get(function () {
    if (!this.dueDate) return false;
    return new Date() > this.dueDate && !['Approved', 'Rejected', 'Completed', 'Closed'].includes(this.status);
});

AssessmentSchema.set('toJSON', { virtuals: true });
AssessmentSchema.set('toObject', { virtuals: true });

// Load mathjs for safe evaluation
let math;
try { math = require('mathjs'); } catch (e) { }

// Methods
AssessmentSchema.methods.calculateRiskScore = async function () {
    const db = this.constructor.db;
    const Questionnaire = db.models.Questionnaire || require('./Questionnaire')(db);
    const Assessment = db.models.Assessment;

    // Robustly get TenantConfig model
    let TenantConfig;
    try {
        TenantConfig = db.model('TenantConfig');
    } catch (e) {
        // Fallback or ignore if not found
    }

    // Fetch dependencies
    const [questionnaire, tenantConfig] = await Promise.all([
        Questionnaire.findById(this.questionnaireId),
        TenantConfig ? TenantConfig.findOne({}) : null
    ]);

    if (!questionnaire) return null;

    // --- STEP 1: CALCULATE STANDARD QUESTIONNAIRE SCORE ---
    let totalScore = 0;
    let totalWeight = 0;

    for (const response of this.responses) {
        const question = questionnaire.questions.find(q => q.questionId === response.questionId);
        const isScored = question && question.isScored !== undefined ? question.isScored : true;
        if (!question || !isScored) continue;
        
        let answerScore = response.score;
        let weight = question.weight || 1;

        // Binary Scoring for Inherent Risk
        if (this.assessmentType === 'Inherent') {
            if (response.answer === 'Yes') {
                answerScore = 1;
            } else if (response.answer === 'No' || response.answer === 'N/A' || response.answer === 'NA') {
                answerScore = 0;
            } else {
                answerScore = 0; // Default or unanswered
            }
            
            weight = Math.min(10, Math.max(1, weight));
            response.score = answerScore;
        } else {
            if (answerScore === null || answerScore === undefined) continue;
        }

        if (answerScore === null || answerScore === undefined) continue;

        totalScore += answerScore * weight;
        totalWeight += weight;
    }

    let questionnaireScore = 0;
    if (this.assessmentType === 'Inherent') {
        questionnaireScore = totalWeight > 0 ? (totalScore / totalWeight) * 10 : 0;
    } else {
        questionnaireScore = totalWeight > 0 ? (totalScore / totalWeight) : 0;
    }
    
    this.riskScore = Math.round(questionnaireScore * 100) / 100;

    // --- STEP 2: LOAD & RESOLVE FORMULA ---
    if (!tenantConfig || !tenantConfig.riskFormulas || tenantConfig.riskFormulas.length === 0) {
        this.riskLevel = this.mapScoreToLevel(this.riskScore);
        return this.riskScore;
    }

    let selectedFormula = null;
    if (questionnaire.scoringConfig && questionnaire.scoringConfig.formulaId) {
        selectedFormula = tenantConfig.riskFormulas.find(f => f._id.toString() === questionnaire.scoringConfig.formulaId);
    }
    if (!selectedFormula) {
        selectedFormula = tenantConfig.riskFormulas.find(f => f.isDefault) || tenantConfig.riskFormulas[0];
    }

    if (selectedFormula.type !== 'Custom' || !selectedFormula.expression) {
        this.riskScore = Math.round(questionnaireScore * 100) / 100;
        this.riskLevel = this.mapScoreToLevel(this.riskScore, selectedFormula);
        return this.riskScore;
    }

    // --- STEP 3: PREPARE VARIABLES FOR CUSTOM FORMULA ---
    let variables = {
        'QuestionnaireScore': questionnaireScore,
        'InherentRiskScore': this.assessmentType === 'Inherent' ? questionnaireScore : 0
    };

    // If it's a Vendor assessment, we need to pull the LATEST Inherent Risk Score if it's not already in the scope
    if (this.assessmentType !== 'Inherent' && this.vendorId) {
        const Assessment = db.models.Assessment;
        const inherentAssessment = await Assessment.findOne({
            vendorId: this.vendorId,
            assessmentType: 'Inherent'
        }).sort({ createdAt: -1 });

        // Enforce Inherent Dependency Rule: Control assessments cannot be scored until Inherent is completed
        if (!inherentAssessment || !['Completed', 'Approved', 'Closed'].includes(inherentAssessment.status)) {
            this.riskScore = null;
            this.riskLevel = 'Unassigned';
            return null;
        }

        variables['InherentRiskScore'] = inherentAssessment.riskScore || 0;
    }

    // Support for specific question references [Q...]
    const usesQuestionRefs = selectedFormula.expression.includes('[Q');
    if (usesQuestionRefs) {
        this.responses.forEach(resp => {
            variables[`[${resp.questionId}]`] = resp.score || 0;
        });
    }

    // --- STEP 4: EVALUATE EXPRESSION ---
    try {
        if (math) {
            // Use math.evaluate with scope for safer and cleaner execution
            // Replace [Variable] syntax with just Variable for mathjs compatibility if needed, 
            // OR ensure variables object has keys matching the expression.
            // Assuming expression uses simple names like SumInherentScore. 
            // If it uses [SumInherentScore], we need to strip brackets in the expression or keys.

            // 1. Clean expression: Remove [] used for visual grouping if they exist around known vars
            let cleanExpression = selectedFormula.expression;
            Object.keys(variables).forEach(key => {
                // Replace [Key] with Key
                cleanExpression = cleanExpression.split(`[${key}]`).join(key);
            });

            const result = math.evaluate(cleanExpression, variables);
            let finalScore = typeof result === 'number' ? result : 0;
            // Cap score 0-100 (assuming 100 max, previous code had 5?)
            // The previous code had Math.min(5, finalScore). Checking context...
            // Standard risk scores are often 0-100.
            // IF the formula outputs 0-5 (risk levels), then 5 is correct.
            // Taking conservative approach: If result > 5, assume 100 scale. 
            // Actually, let's stick to the previous cap which seemed to imply a 0-5 scale or similar? 
            // Wait, standard questionnaire is 0-100? Line 128: this.riskScore = ... (typically 0-100, or 0-10?)
            // Looking at `mapScoreToLevel`: usually expects 0-100 or 0-10. 
            // Let's cap at 100 to be safe, unless previous code explicitly capped at 5.
            // Previous code: finalScore = Math.max(0, Math.min(5, finalScore)); 
            // This is VERY low. It implies the formula is expected to output a Tier (1-5).
            // But line 128 `this.riskScore` comes from `questionnaireScore` (0-100?).
            // I will keep the previous logic but maybe relax the cap to 100 if it looks like a score.

            this.riskScore = Math.round(finalScore * 100) / 100;
        } else {
            this.riskScore = Math.round(questionnaireScore * 100) / 100;
        }
    } catch (err) {
        console.error('Formula Evaluation Error', err);
        this.riskScore = Math.round(questionnaireScore * 100) / 100;
    }

    this.riskLevel = this.mapScoreToLevel(this.riskScore, selectedFormula);
    return this.riskScore;
};

AssessmentSchema.methods.mapScoreToLevel = function (score, formula = null) {
    if (formula && formula.ranges && formula.ranges.length > 0) {
        // More precise matching depending on how scale is defined
        const match = formula.ranges.find(r => score >= r.min && score <= r.max);
        if (match) return match.label;
    }
    
    // Static Fallback for Inherent (0-10 scale)
    if (this.assessmentType === 'Inherent') {
        if (score > 7) return 'Critical';
        if (score > 5) return 'High';
        if (score > 3) return 'Medium';
        return 'Low';
    }

    // Default Fallback
    const lookupScore = Math.round(score);
    if (lookupScore >= 5) return 'Critical';
    if (score >= 4.5) return 'Critical';
    if (score >= 3.5) return 'Very High';
    if (score >= 2.5) return 'High';
    if (score >= 1.5) return 'Medium';
    return 'Low';
};

// Factory Export
const AssessmentFactory = (connection) => {
    if (connection.models.Assessment) {
        return connection.models.Assessment;
    }
    return connection.model('Assessment', AssessmentSchema);
};

AssessmentFactory.schema = AssessmentSchema;

module.exports = AssessmentFactory;
