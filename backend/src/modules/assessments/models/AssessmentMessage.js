const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const AssessmentMessageSchema = new Schema({
    assessmentId: {
        type: Schema.Types.ObjectId,
        ref: 'Assessment',
        required: true
    },
    questionId: {
        type: String, // Matches the questionId in the Questionnaire/Assessment
        required: true
    },
    sender: {
        userId: {
            type: Schema.Types.ObjectId,
            required: true
        },
        name: {
            type: String,
            required: true
        },
        role: {
            type: String,
            required: true,
            enum: ['Administrator', 'Risk Manager', 'Vendor', 'Assessor', 'Business Owner'] // Business Owner shouldn't use it, but schema supports it
        },
        model: {
            type: String,
            enum: ['User', 'VendorUser'], // Identify if sender is internal or external
            default: 'User'
        }
    },
    content: {
        type: String,
        required: true,
        trim: true
    },
    isRead: {
        type: Boolean,
        default: false
    },
    readBy: [{
        userId: Schema.Types.ObjectId,
        readAt: Date
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for fast retrieval by assessment + question
AssessmentMessageSchema.index({ assessmentId: 1, questionId: 1, createdAt: 1 });

const AssessmentMessageFactory = (connection) => {
    if (connection.models.AssessmentMessage) {
        return connection.models.AssessmentMessage;
    }
    return connection.model('AssessmentMessage', AssessmentMessageSchema);
};

AssessmentMessageFactory.schema = AssessmentMessageSchema;

module.exports = AssessmentMessageFactory;
