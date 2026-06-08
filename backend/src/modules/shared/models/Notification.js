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
            'SYSTEM',
            // Remediation notifications
            'REMEDIATION_PLAN_APPROVAL_REQUIRED',
            'REMEDIATION_PLAN_APPROVED',
            'REMEDIATION_PLAN_REJECTED',
            'REMEDIATION_SLA_REMINDER',
            'REMEDIATION_ESCALATION_BM',
            'REMEDIATION_ESCALATION_VENDOR',
            'REMEDIATION_EVIDENCE_UPLOADED',
            'REMEDIATION_VALIDATION_REQUESTED',
            'REMEDIATION_FINAL_APPROVAL_REQUIRED',
            'REMEDIATION_RISK_RESOLVED',
            'REMEDIATION_OVERRIDE_USED'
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

/**
 * Return the _id strings of every active Admin user in the tenant DB so
 * notification emitters can fan out to admins as silent supervisors.
 * Callers use a Set to de-dupe against explicit recipients (BOs, assignees).
 *
 * Admins are still subject to the same self-exclusion rule as any other
 * recipient: if an admin is also the actor performing the action, the caller
 * should remove their id from the final set.
 */
NotificationFactory.getAdminRecipientIds = async (tenantDb) => {
    try {
        const User = tenantDb.models.User
            || require('../../access_control/models/User')(tenantDb);
        const admins = await User.find({ role: 'Administrator', isActive: true }).select('_id').lean();
        return admins.map(a => a._id.toString());
    } catch (err) {
        console.warn('[Notification] Failed to fetch admin recipients:', err.message);
        return [];
    }
};

module.exports = NotificationFactory;
