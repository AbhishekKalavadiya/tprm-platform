const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tenant',
        required: true
    },
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['ASSESSMENT_ASSIGNED', 'ASSESSMENT_SUBMITTED', 'ASSESSMENT_APPROVED', 'ASSESSMENT_REJECTED', 'ASSESSMENT_REVIEW_NEEDED', 'SYSTEM'],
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

module.exports = mongoose.model('Notification', NotificationSchema);
