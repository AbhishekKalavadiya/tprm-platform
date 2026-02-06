/**
 * =============================================================================
 * Audit Log Model - MongoDB Schema
 * =============================================================================
 * 
 * Immutable audit trail of all significant actions in the system.
 * Required for compliance and security auditing.
 * 
 * Every action including:
 * - User authentication (login/logout)
 * - CRUD operations on resources
 * - Status changes
 * - Document uploads/downloads
 * - etc.
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Audit Log Schema Definition
// =============================================================================
const AuditLogSchema = new mongoose.Schema({
    // User who performed the action (null for system actions)
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // User's email at time of action (for historical reference)
    userEmail: {
        type: String
    },

    // User's role at time of action
    userRole: {
        type: String
    },

    // Type of action performed
    action: {
        type: String,
        required: [true, 'Action is required'],
        enum: [
            // Authentication
            'LOGIN',
            'LOGOUT',
            'LOGIN_FAILED',
            'PASSWORD_CHANGE',
            'PASSWORD_RESET',

            // User management
            'USER_CREATE',
            'USER_UPDATE',
            'USER_DELETE',
            'USER_INVITE',

            // Vendor management
            'VENDOR_CREATE',
            'VENDOR_UPDATE',
            'VENDOR_DELETE',
            'VENDOR_STATUS_CHANGE',
            'OFFBOARDING_INITIATED',
            'VENDOR_OFFBOARDED',
            'OFFBOARDING_APPROVED',

            // Questionnaire management
            'QUESTIONNAIRE_CREATE',
            'QUESTIONNAIRE_IMPORT',
            'QUESTIONNAIRE_UPDATE',
            'QUESTIONNAIRE_DELETE',

            // Assessment management
            'ASSESSMENT_CREATE',
            'ASSESSMENT_SEND',
            'ASSESSMENT_START',
            'ASSESSMENT_SUBMIT',
            'ASSESSMENT_REVIEW',
            'ASSESSMENT_APPROVE',
            'ASSESSMENT_REJECT',
            'ASSESSMENT_CLOSE',
            'ASSESSMENT_UPDATE',
            'ASSESSMENT_DELETE',    // Added for assessment deletion
            'ASSESSMENT_CLEANUP',   // Added for orphaned assessment cleanup

            // Response actions
            'RESPONSE_SUBMIT',
            'RESPONSE_UPDATE',
            'FOLLOWUP_QUESTION',
            'FOLLOWUP_RESPONSE',
            'ASSESSMENT_RESPONSE_FLAG', // Added for assessor flagging

            // Document actions
            'DOCUMENT_UPLOAD',
            'DOCUMENT_DELETE',
            'DOCUMENT_DOWNLOAD',

            // System actions
            'SYSTEM_ERROR',
            'SETTING_CHANGE',
            'EXPORT_DATA',
            'OTHER'
        ]
    },

    // Resource type affected
    resourceType: {
        type: String,
        enum: ['User', 'Vendor', 'Questionnaire', 'Assessment', 'Document', 'Tenant', 'System']
    },

    // Resource ID affected
    resourceId: {
        type: mongoose.Schema.Types.ObjectId
    },

    // Human-readable description of what happened
    description: {
        type: String,
        required: [true, 'Description is required'],
        maxlength: [1000, 'Description cannot exceed 1000 characters']
    },

    // Previous state (for updates)
    previousState: {
        type: mongoose.Schema.Types.Mixed
    },

    // New state (for updates)
    newState: {
        type: mongoose.Schema.Types.Mixed
    },

    // IP address of the request
    ipAddress: {
        type: String
    },

    // User agent (browser/client info)
    userAgent: {
        type: String
    },

    // Request method (GET, POST, etc.)
    method: {
        type: String
    },

    // Request endpoint
    endpoint: {
        type: String
    },

    // Was the action successful?
    isSuccess: {
        type: Boolean,
        default: true
    },

    // Error message if action failed
    errorMessage: {
        type: String
    },

    // Additional metadata
    metadata: {
        type: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

// =============================================================================
// Indexes for Performance
// =============================================================================

// Index for time-based queries
AuditLogSchema.index({ createdAt: -1 });

// Index for user activity queries
AuditLogSchema.index({ userId: 1, createdAt: -1 });

// Index for resource queries
AuditLogSchema.index({ resourceType: 1, resourceId: 1 });

// Index for action type queries
AuditLogSchema.index({ action: 1, createdAt: -1 });

// TTL index - auto-delete logs after 2 years (optional, adjust as needed)
// AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 63072000 });

// =============================================================================
// Static Methods
// =============================================================================

/**
 * Log an action
 * @param {Object} logData - Data to log
 */
AuditLogSchema.statics.log = async function (logData) {
    try {
        const log = new this(logData);
        await log.save();
        return log;
    } catch (error) {
        console.error('Audit log error:', error);
        // Don't throw - audit logging should not break main operations
        return null;
    }
};

/**
 * Get logs for a specific resource
 * @param {string} resourceType - Type of resource
 * @param {string} resourceId - Resource ID
 */
AuditLogSchema.statics.getResourceHistory = function (resourceType, resourceId) {
    return this.find({
        resourceType,
        resourceId
    })
        .sort({ createdAt: -1 })
        .populate('userId', 'name email')
        .limit(100);
};

/**
 * Get user activity
 * @param {string} userId - User ID
 * @param {number} limit - Max number of logs to return
 */
AuditLogSchema.statics.getUserActivity = function (userId, limit = 50) {
    return this.find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit);
};

// Make the collection append-only (prevent updates and deletes)
// Note: This is enforced at the application level
AuditLogSchema.pre('findOneAndUpdate', function () {
    throw new Error('Audit logs cannot be modified');
});

AuditLogSchema.pre('findOneAndDelete', function () {
    throw new Error('Audit logs cannot be deleted');
});

const AuditLogFactory = (connection) => {
    if (connection.models.AuditLog) {
        return connection.models.AuditLog;
    }
    return connection.model('AuditLog', AuditLogSchema);
};

AuditLogFactory.schema = AuditLogSchema;

module.exports = AuditLogFactory;
