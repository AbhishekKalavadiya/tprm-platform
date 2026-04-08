/**
 * =============================================================================
 * Risk Model (Risk Management Module)
 * =============================================================================
 * 
 * Main model for tracking vendor risks throughout their lifecycle.
 * Supports two-stage approval workflow (Assessor creates → Admin approves → Vendor sees).
 */

const mongoose = require('mongoose');

// =============================================================================
// Risk Schema Definition
// =============================================================================
const RiskSchema = new mongoose.Schema({
    // -------------------------------------------------------------------------
    // Identification
    // -------------------------------------------------------------------------
    riskId: {
        type: String,
        required: true,
        unique: true,
        index: true
    }, // Format: RISK-YYYY-NNN
    title: {
        type: String,
        required: [true, 'Risk title is required'],
        trim: true,
        maxlength: 500
    },
    description: {
        type: String,
        required: [true, 'Risk description is required'],
        maxlength: 10000
    },
    sourceType: {
        type: String,
        enum: ['Questionnaire', 'Assessment', 'Manual', 'AutoFlagged', 'External'],
        default: 'Manual'
    },

    // -------------------------------------------------------------------------
    // Source References
    // -------------------------------------------------------------------------
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        required: [true, 'Vendor is required'],
        index: true
    },
    assessmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assessment',
        index: true // ensure index for "Get all risks for an assessment"
    },
    questionnaireId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Questionnaire'
    },
    questionIds: [{
        type: String // Question IDs within questionnaire
    }],

    // -------------------------------------------------------------------------
    // Classification
    // -------------------------------------------------------------------------
    riskTypeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RiskType',
        required: [true, 'Risk type is required']
    },
    riskCategoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RiskCategory',
        required: [true, 'Risk category is required']
    },
    frameworks: [{
        frameworkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Framework' },
        controlId: { type: String }, // Control reference within framework
        controlName: { type: String }
    }],
    tags: [{
        type: String,
        trim: true,
        maxlength: 50
    }],

    // -------------------------------------------------------------------------
    // Risk Assessment (Inherent Risk)
    // -------------------------------------------------------------------------
    impact: {
        type: Number,
        min: 1,
        max: 5,
        required: [true, 'Impact score is required']
    },
    likelihood: {
        type: Number,
        min: 1,
        max: 5,
        required: [true, 'Likelihood score is required']
    },
    inherentRiskScore: {
        type: Number,
        min: 1,
        max: 25
    }, // Calculated: impact * likelihood
    riskLevel: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low'],
        index: true
    },

    // -------------------------------------------------------------------------
    // Residual Risk (After Controls)
    // -------------------------------------------------------------------------
    residualImpact: {
        type: Number,
        min: 1,
        max: 5
    },
    residualLikelihood: {
        type: Number,
        min: 1,
        max: 5
    },
    residualRiskScore: {
        type: Number,
        min: 1,
        max: 25
    },
    residualRiskLevel: {
        type: String,
        enum: ['Critical', 'High', 'Medium', 'Low']
    },

    // -------------------------------------------------------------------------
    // Treatment & Remediation
    // -------------------------------------------------------------------------
    riskTreatment: {
        type: String,
        enum: ['Mitigate', 'Accept', 'Transfer', 'Avoid'],
        default: 'Mitigate'
    },
    recommendedRemediation: {
        type: String,
        maxlength: 10000
    },
    priority: {
        type: String,
        enum: ['P0', 'P1', 'P2', 'P3'],
        default: 'P2',
        index: true
    },
    targetDate: {
        type: Date,
        index: true
    },

    // -------------------------------------------------------------------------
    // Vendor Response (Filled by Vendor)
    // -------------------------------------------------------------------------
    vendorResponse: {
        responseMessage: { type: String, maxlength: 10000 },
        remediationPlan: { type: String, maxlength: 10000 },
        targetCompletionDate: { type: Date },
        respondedAt: { type: Date },
        respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    },

    // -------------------------------------------------------------------------
    // Validation (Filled by Assessor after vendor claims fix)
    // -------------------------------------------------------------------------
    validation: {
        isValidated: { type: Boolean, default: false },
        validationNotes: { type: String, maxlength: 5000 },
        validatedAt: { type: Date },
        validatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    },

    // -------------------------------------------------------------------------
    // Risk Acceptance (Admin only - for "Accept" treatment)
    // -------------------------------------------------------------------------
    acceptance: {
        isAccepted: { type: Boolean, default: false },
        justification: { type: String, maxlength: 10000 },
        conditions: { type: String, maxlength: 5000 },
        reviewDate: { type: Date },
        acceptedAt: { type: Date },
        acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    },

    // -------------------------------------------------------------------------
    // Workflow Status
    // -------------------------------------------------------------------------
    currentStatus: {
        type: String,
        enum: [
            // Existing
            'Identified',           // Initial state
            'Under Assessment',     // Being evaluated
            'Awaiting Vendor Response', // Waiting for vendor to respond
            'In Remediation',       // Vendor working on fix
            'Pending Validation',   // Vendor claims fixed, awaiting validation
            'Resolved',             // Fix validated
            'Accepted',             // Risk formally accepted (not fixed)
            'Closed',               // Final state
            'Reopened',             // Previously resolved but reopened
            // NEW — remediation workflow states
            'Awaiting Remediation Plan',
            'Remediation Plan Review',
            'Remediation In Progress',
            'Escalated',
            'Awaiting Validation'
        ],
        default: 'Identified',
        index: true
    },

    // -------------------------------------------------------------------------
    // Two-Stage Approval Workflow
    // -------------------------------------------------------------------------
    adminApprovalStatus: {
        type: String,
        enum: ['Draft', 'Pending Admin Review', 'Approved', 'Rejected'],
        default: 'Draft',
        index: true
    },
    visibleToVendor: {
        type: Boolean,
        default: false,
        index: true
    },
    approvalDetails: {
        approvedAt: { type: Date },
        approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        rejectedAt: { type: Date },
        rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        rejectionReason: { type: String, maxlength: 2000 }
    },

    // -------------------------------------------------------------------------
    // Ownership & Assignment
    // -------------------------------------------------------------------------
    raisedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }, // Assessor who created the risk
    riskOwnerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }, // Person responsible for remediation (usually vendor)
    reviewerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }, // Person assigned to review/validate

    // -------------------------------------------------------------------------
    // Dates & Metrics
    // -------------------------------------------------------------------------
    identifiedDate: {
        type: Date,
        default: Date.now,
        index: true
    },
    closedDate: { type: Date },
    daysOpen: { type: Number, default: 0 },
    isOverdue: { type: Boolean, default: false, index: true },

    // -------------------------------------------------------------------------
    // Remediation Workflow (Phase 2 adds business logic)
    // -------------------------------------------------------------------------
    remediationStartDate: { type: Date, index: true },
    remediationDeadline: { type: Date, index: true },
    businessManagerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    slaConfig: {
        riskLevel: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'] },
        deadlineDays: { type: Number }
    },
    remediationPlanSteps: [{
        stepNumber: { type: Number, required: true },
        title: { type: String, required: true, maxlength: 200 },
        description: { type: String, required: true, maxlength: 2000 },
        estimatedEffort: { type: String, maxlength: 100 },
        responsibilities: [{ type: String, trim: true }]
    }],
    remediationTemplateId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RemediationTemplate',
        default: null
    },
    approvalStages: {
        remediationPlan: {
            businessOwner: {
                approved: { type: Boolean, default: false },
                approvedAt: { type: Date },
                approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                comments: { type: String, maxlength: 2000 }
            },
            riskManager: {
                approved: { type: Boolean, default: false },
                approvedAt: { type: Date },
                approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                comments: { type: String, maxlength: 2000 }
            },
            overridden: {
                overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                overriddenAt: { type: Date },
                reason: { type: String, maxlength: 2000 }
            }
        },
        finalApproval: {
            businessOwner: {
                approved: { type: Boolean, default: false },
                approvedAt: { type: Date },
                approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                comments: { type: String, maxlength: 2000 }
            },
            riskManager: {
                approved: { type: Boolean, default: false },
                approvedAt: { type: Date },
                approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                comments: { type: String, maxlength: 2000 }
            },
            overridden: {
                overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
                overriddenAt: { type: Date },
                reason: { type: String, maxlength: 2000 }
            }
        }
    },
    escalationHistory: [{
        escalatedAt: { type: Date, default: Date.now },
        reason: { type: String, maxlength: 500 },
        resolvedAt: { type: Date },
        resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    }],
    remindersSent: [{
        daysBeforeDeadline: { type: Number },
        sentAt: { type: Date, default: Date.now }
    }],

    // -------------------------------------------------------------------------
    // Soft Delete
    // -------------------------------------------------------------------------
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }

}, { timestamps: true });

// =============================================================================
// Indexes
// =============================================================================
RiskSchema.index({ vendorId: 1, currentStatus: 1 });
RiskSchema.index({ vendorId: 1, adminApprovalStatus: 1 });
RiskSchema.index({ riskLevel: 1, currentStatus: 1 });
RiskSchema.index({ targetDate: 1, isOverdue: 1 });
RiskSchema.index({ createdAt: -1 });
RiskSchema.index({ remediationDeadline: 1, currentStatus: 1 });
RiskSchema.index({ businessManagerId: 1, currentStatus: 1 });

// =============================================================================
// Pre-save Middleware
// =============================================================================
RiskSchema.pre('save', function (next) {
    // Calculate inherent risk score
    if (this.impact && this.likelihood) {
        this.inherentRiskScore = this.impact * this.likelihood;

        // Calculate risk level based on score
        if (this.inherentRiskScore >= 20) {
            this.riskLevel = 'Critical';
        } else if (this.inherentRiskScore >= 12) {
            this.riskLevel = 'High';
        } else if (this.inherentRiskScore >= 6) {
            this.riskLevel = 'Medium';
        } else {
            this.riskLevel = 'Low';
        }
    }

    // Calculate residual risk score if provided
    if (this.residualImpact && this.residualLikelihood) {
        this.residualRiskScore = this.residualImpact * this.residualLikelihood;

        if (this.residualRiskScore >= 20) {
            this.residualRiskLevel = 'Critical';
        } else if (this.residualRiskScore >= 12) {
            this.residualRiskLevel = 'High';
        } else if (this.residualRiskScore >= 6) {
            this.residualRiskLevel = 'Medium';
        } else {
            this.residualRiskLevel = 'Low';
        }
    }

    // Calculate days open
    if (this.identifiedDate && !this.closedDate) {
        const now = new Date();
        const diffTime = Math.abs(now - this.identifiedDate);
        this.daysOpen = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Check overdue status
    if (this.targetDate && !this.closedDate) {
        this.isOverdue = new Date() > this.targetDate;
    }

    next();
});

// =============================================================================
// Static Methods
// =============================================================================

/**
 * Generate next sequential risk ID for the year
 */
RiskSchema.statics.generateRiskId = async function () {
    const year = new Date().getFullYear();
    const prefix = `RISK-${year}-`;

    // Find the highest risk number for this year
    const lastRisk = await this.findOne({
        riskId: { $regex: `^${prefix}` }
    }).sort({ riskId: -1 }).lean();

    let nextNum = 1;
    if (lastRisk) {
        const lastNum = parseInt(lastRisk.riskId.split('-')[2], 10);
        nextNum = lastNum + 1;
    }

    return `${prefix}${String(nextNum).padStart(4, '0')}`;
};

/**
 * Get all risks for a specific assessment
 */
RiskSchema.statics.findByAssessment = function (assessmentId) {
    return this.find({ assessmentId: assessmentId });
};

/**
 * Get all open risks for a vendor
 * Open = Status not 'Resolved', 'Closed', 'Accepted' (unless accepted is considered open context)
 * Usually Open means actionable.
 */
RiskSchema.statics.findOpenRisksByVendor = function (vendorId) {
    return this.find({
        vendorId: vendorId,
        currentStatus: {
            $in: [
                'Identified', 'Under Assessment', 'Awaiting Vendor Response',
                'In Remediation', 'Pending Validation', 'Reopened',
                'Awaiting Remediation Plan', 'Remediation Plan Review',
                'Remediation In Progress', 'Escalated', 'Awaiting Validation'
            ]
        },
        isDeleted: false
    });
};

/**
 * Get risks created in a specific assessment type
 * Aggregation to join with Assessment and filter by type
 */
RiskSchema.statics.findByAssessmentType = async function (assessmentType) {
    // Requires lookup on Assessment
    return this.aggregate([
        {
            $lookup: {
                from: 'assessments',
                localField: 'assessmentId',
                foreignField: '_id',
                as: 'assessment'
            }
        },
        { $unwind: '$assessment' },
        { $match: { 'assessment.assessmentType': assessmentType } }
    ]);
};

// =============================================================================
// Virtuals
// =============================================================================
RiskSchema.virtual('vendor', {
    ref: 'Vendor',
    localField: 'vendorId',
    foreignField: '_id',
    justOne: true
});

RiskSchema.virtual('riskType', {
    ref: 'RiskType',
    localField: 'riskTypeId',
    foreignField: '_id',
    justOne: true
});

RiskSchema.virtual('riskCategory', {
    ref: 'RiskCategory',
    localField: 'riskCategoryId',
    foreignField: '_id',
    justOne: true
});

RiskSchema.virtual('comments', {
    ref: 'RiskComment',
    localField: '_id',
    foreignField: 'riskId'
});

RiskSchema.virtual('statusHistory', {
    ref: 'RiskStatusHistory',
    localField: '_id',
    foreignField: 'riskId'
});

RiskSchema.set('toJSON', { virtuals: true });
RiskSchema.set('toObject', { virtuals: true });

// =============================================================================
// Factory Export
// =============================================================================
const RiskFactory = (connection) => {
    if (connection.models.Risk) {
        return connection.models.Risk;
    }
    return connection.model('Risk', RiskSchema);
};

RiskFactory.schema = RiskSchema;

module.exports = RiskFactory;
