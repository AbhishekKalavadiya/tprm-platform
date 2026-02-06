/**
 * =============================================================================
 * CM Notification Model (Per-Tenant Database)
 * =============================================================================
 * Stores in-app notifications for the tenant.
 */

const mongoose = require('mongoose');

const CMNotificationSchema = new mongoose.Schema({
    type: {
        type: String,
        required: true,
        enum: ['RISK_SCORE_DROP', 'NEW_CRITICAL_FINDING', 'NEW_HIGH_FINDING', 'VENDOR_STATUS_CHANGE']
    },

    title: {
        type: String,
        required: true
    },

    message: {
        type: String,
        required: true
    },

    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMVendor'
    },

    findingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CMFinding'
    },

    read: {
        type: Boolean,
        default: false
    },

    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for efficient querying by read status and date
CMNotificationSchema.index({ read: 1, createdAt: -1 });

const CMNotificationFactory = (connection) => {
    if (connection.models.CMNotification) {
        return connection.models.CMNotification;
    }
    return connection.model('CMNotification', CMNotificationSchema);
};

CMNotificationFactory.schema = CMNotificationSchema;

module.exports = CMNotificationFactory;
