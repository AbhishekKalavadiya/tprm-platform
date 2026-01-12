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
    // Tenant this assessment belongs to
    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },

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
    }]
}, {
    timestamps: true
});

// =============================================================================
// Indexes
// =============================================================================
AssessmentSchema.index({ tenantId: 1, status: 1 });
AssessmentSchema.index({ tenantId: 1, vendorId: 1 });
AssessmentSchema.index({ tenantId: 1, dueDate: 1 });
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
AssessmentSchema.methods.calculateRiskScore = async function () {
    const Questionnaire = mongoose.model('Questionnaire');
    const questionnaire = await Questionnaire.findById(this.questionnaireId);

    if (!questionnaire) return null;

    let totalScore = 0;
    let totalWeight = 0;

    for (const response of this.responses) {
        const question = questionnaire.questions.find(
            q => q.questionId === response.questionId
        );

        if (question && response.score !== null) {
            totalScore += response.score * question.weight;
            totalWeight += question.weight;
        }
    }

    if (totalWeight === 0) return null;

    this.riskScore = Math.round((totalScore / totalWeight) * 100) / 100;

    // Determine risk level
    if (this.riskScore >= 80) this.riskLevel = 'Low';
    else if (this.riskScore >= 60) this.riskLevel = 'Medium';
    else if (this.riskScore >= 40) this.riskLevel = 'High';
    else this.riskLevel = 'Critical';

    return this.riskScore;
};

module.exports = mongoose.model('Assessment', AssessmentSchema);
