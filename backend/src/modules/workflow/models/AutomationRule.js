/**
 * Automation Rule Model
 * Defines automated workflow rules that trigger actions based on conditions
 */

const mongoose = require('mongoose');

const automationRuleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },

    // Rule Status
    isActive: {
        type: Boolean,
        default: true
    },

    // Trigger Configuration
    trigger: {
        type: {
            type: String,
            enum: [
                'vendor_created',
                'vendor_updated',
                'assessment_completed',
                'assessment_overdue',
                'assessment_sent',
                'assessment_submitted',
                'assessment_rejected',
                'inherent_assessment_created',
                'risk_score_changed',
                'contract_expiring',
                'vendor_inactive',
                'scheduled'  // For time-based triggers
            ],
            required: true
        },
        // Conditions that must be met for trigger to fire
        conditions: [{
            field: String,          // e.g., 'riskTier', 'status', 'daysInactive'
            operator: {
                type: String,
                enum: ['equals', 'not_equals', 'greater_than', 'less_than', 'contains', 'in', 'exists']
            },
            value: mongoose.Schema.Types.Mixed  // Can be string, number, array
        }],
        // For scheduled triggers
        schedule: {
            frequency: {
                type: String,
                enum: ['daily', 'weekly', 'monthly', 'yearly']
            },
            time: String,  // e.g., '02:00'
            dayOfWeek: Number,  // 0-6 for weekly
            dayOfMonth: Number  // 1-31 for monthly
        }
    },

    // Actions to Execute
    actions: [{
        type: {
            type: String,
            enum: [
                'send_email',
                'update_field',
                'create_assessment',
                'change_status',
                'assign_user',
                'archive_vendor',
                'send_notification',
                'webhook'
            ],
            required: true
        },
        config: mongoose.Schema.Types.Mixed  // Action-specific configuration
    }],

    // Execution Settings
    runOnce: {
        type: Boolean,
        default: false  // If true, rule only executes once per entity
    },
    cooldownMinutes: {
        type: Number,
        default: 0  // Minimum time between executions for same entity
    },

    // Tracking
    lastExecuted: Date,
    executionCount: {
        type: Number,
        default: 0
    },
    lastError: String,

    // Audit
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Update timestamp on save
automationRuleSchema.pre('save', function (next) {
    this.updatedAt = new Date();
    next();
});

// Indexes for performance
automationRuleSchema.index({ isActive: 1, 'trigger.type': 1 });
automationRuleSchema.index({ createdAt: -1 });

const AutomationRuleFactory = (connection) => {
    if (connection.models.AutomationRule) {
        return connection.models.AutomationRule;
    }
    return connection.model('AutomationRule', automationRuleSchema);
};

AutomationRuleFactory.schema = automationRuleSchema;

module.exports = AutomationRuleFactory;
