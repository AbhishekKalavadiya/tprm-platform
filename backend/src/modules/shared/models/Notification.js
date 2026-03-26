const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: [
            'ASSESSMENT_ASSIGNED', 'ASSESSMENT_SUBMITTED',
            'ASSESSMENT_APPROVED', 'ASSESSMENT_REJECTED', 'ASSESSMENT_REVIEW_NEEDED',
            'ASSESSMENT_PENDING_APPROVAL', 'ASSESSMENT_APPROVED_CONDITIONAL',
            'VENDOR_APPROVED', 'VENDOR_REJECTED', 'VENDOR_APPROVED_CONDITIONAL',
            'SYSTEM'
        ],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    link: {
        type: String,   // e.g. "/assessments/:id" or "/vendors/:id"
        default: null
    },
    resourceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assessment' // Or generic if needed
    },
    resourceType: {
        type: String,
        default: 'Assessment'
    },
    isRead: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const NotificationFactory = (connection) => {
    if (connection.models.Notification) {
        return connection.models.Notification;
    }
    return connection.model('Notification', NotificationSchema);
};

NotificationFactory.schema = NotificationSchema;

module.exports = NotificationFactory;
