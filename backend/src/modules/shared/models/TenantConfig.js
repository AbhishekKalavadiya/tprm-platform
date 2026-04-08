/**
 * =============================================================================
 * Tenant Config Model - MongoDB Schema
 * =============================================================================
 * 
 * Stores tenant-specific configurations including:
 * 1. Scoring Models (Quantitative vs Qualitative)
 * 2. Risk Formulas
 * 3. Custom Risk Levels
 * 
 * This allows each tenant to define their own risk methodology.
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Risk Level Schema (e.g., "High", "Critical")
// =============================================================================
const RiskLevelSchema = new mongoose.Schema({
    // Display label (e.g., "High Risk")
    label: {
        type: String,
        required: true,
        trim: true
    },

    // Numeric value for calculation (e.g., 10 or 3)
    value: {
        type: Number,
        required: true
    },

    // UI Color (Hex code)
    color: {
        type: String,
        default: '#6b7280' // Gray default
    },

    // For Quantitative Ranges (e.g., 80 to 100)
    minScore: {
        type: Number,
        default: null
    },
    maxScore: {
        type: Number,
        default: null
    },

    // Description of this risk level
    description: String
}, { _id: true });

// =============================================================================
// Scoring Model Schema
// =============================================================================
const ScoringModelSchema = new mongoose.Schema({
    // Model Name (e.g., "Standard Quantitative", "5-Level Qualitative")
    name: {
        type: String,
        required: true,
        trim: true
    },

    // Model Type
    type: {
        type: String,
        enum: ['Quantitative', 'Qualitative'],
        required: true
    },

    // Description
    description: String,

    // The levels defined for this model
    levels: [RiskLevelSchema],

    // Is this the default model for new questionnaires?
    isDefault: {
        type: Boolean,
        default: false
    }
}, { _id: true });

// =============================================================================
// Risk Formula Schema
// =============================================================================
const RiskFormulaSchema = new mongoose.Schema({
    // Formula Name (e.g., "Weighted Average", "Max Risk")
    name: {
        type: String,
        required: true,
        trim: true
    },

    // The formula definition
    // For now simple enum, future can be expression string
    type: {
        type: String,
        enum: ['Weighted Average', 'Max Value', 'Sum', 'Custom'],
        default: 'Weighted Average'
    },

    // Custom formula expression (if type is Custom)
    // e.g., "(TotalInherent * 0.4) + (QuestionnaireScore * 0.6)"
    expression: String,

    // Visual formula builder tokens (NEW)
    // Stores the visual representation of the formula
    // Using Mixed type to accept any token structure from the frontend
    tokens: {
        type: [mongoose.Schema.Types.Mixed],
        default: []
    },

    // Variables used in the formula
    // e.g., [{ id: 'Q1', type: 'Question' }, { id: 'TotalInherent', type: 'System' }]
    variables: [{
        id: String, // Variable ID (e.g., 'Q1', 'TotalInherent', 'Formula_123')
        type: {
            type: String,
            enum: ['Question', 'Formula', 'System'],
            default: 'System'
        },
        label: String // Display name for UI
    }],

    // Show this formula breakdown on the Vendor Profile?
    isVisibleOnVendorProfile: {
        type: Boolean,
        default: false
    },

    // Ranges for mapping final score to Risk Level
    // e.g. 0-5 = Low, 6-10 = High
    ranges: [{
        min: Number,
        max: Number,
        label: String,
        color: {
            type: String,
            default: '#808080'
        }
    }],

    // Is this the default formula?
    isDefault: {
        type: Boolean,
        default: false
    },

    // Is the formula active? (Visible in Details tab)
    isActive: {
        type: Boolean,
        default: true
    }
}, { _id: true });

// =============================================================================
// Main Tenant Config Schema
// =============================================================================
const TenantConfigSchema = new mongoose.Schema({
    // Link to the Tenant (MasterTenant)
    tenantId: {
        type: String, // Storing slug/id reference
        required: true,
        unique: true,
        index: true
    },

    // Scoring Models
    scoringModels: [ScoringModelSchema],

    // Risk Formulas
    riskFormulas: [RiskFormulaSchema],

    // Default weights for the "Standard" scoring model
    riskFactorWeights: {
        industry: { type: Number, default: 20 },
        dataElements: { type: Number, default: 25 },
        assessmentScore: { type: Number, default: 30 },
        contractValue: { type: Number, default: 15 },
        compliance: { type: Number, default: 10 }
    },

    // Configurable score mappings for each risk factor
    riskScoreMappings: {
        // Industry → score mapping (e.g., { "Financial Services": 80, "Healthcare": 75 })
        industry: {
            type: Map,
            of: Number,
            default: new Map([
                ['IT Services', 60], ['Cloud Provider', 65], ['SaaS', 60],
                ['Consulting', 45], ['Financial Services', 80], ['Healthcare', 75],
                ['Manufacturing', 55], ['Marketing', 40], ['Legal', 50],
                ['HR Services', 40], ['Retail', 50], ['Other', 50]
            ])
        },
        // Data element type → score mapping (e.g., { "PII": 30, "Financial Data": 25 })
        dataElements: {
            type: Map,
            of: Number,
            default: new Map([
                ['PII', 30], ['PHI', 35], ['Financial Data', 25],
                ['Credentials', 30], ['Intellectual Property', 20],
                ['Public Data', 5], ['Internal Data', 10], ['Other', 10]
            ])
        },
        // Contract value thresholds → score (array of { min, max, score })
        contractValue: {
            type: [{
                min: { type: Number, required: true },
                max: { type: Number, default: null }, // null = no upper limit
                score: { type: Number, required: true }
            }],
            default: [
                { min: 0, max: 49999, score: 30 },
                { min: 50000, max: 99999, score: 45 },
                { min: 100000, max: 499999, score: 60 },
                { min: 500000, max: 999999, score: 75 },
                { min: 1000000, max: null, score: 90 }
            ]
        },
        // Certification name → reduction points (e.g., { "SOC 2": 25, "ISO 27001": 20 })
        compliance: {
            type: Map,
            of: Number,
            default: new Map([
                ['SOC 2', 25], ['ISO 27001', 20], ['GDPR Compliant', 15],
                ['HIPAA', 20], ['PCI DSS', 15], ['Other', 10]
            ])
        },
        // Base compliance score when no certifications exist
        complianceBaseScore: { type: Number, default: 70 }
    },

    // Last updated info
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    // Email Configuration (SMTP)
    emailSettings: {
        host: { type: String, trim: true },
        port: { type: Number, default: 587 },
        secure: { type: Boolean, default: false }, // true for 465, false for other ports
        user: { type: String, trim: true },
        pass: { type: String, trim: true }, // Should be encrypted in a real app, storing plain for now as per context
        fromEmail: { type: String, trim: true },
        fromName: { type: String, trim: true },
        enabled: { type: Boolean, default: false }
    },

    // Remediation SLA configuration
    remediationSLA: {
        escalationEnabled: { type: Boolean, default: true },
        critical: {
            responseDeadlineDays: { type: Number, default: 3 },
            reminderSchedule: [{
                daysBeforeDeadline: { type: Number, required: true },
                notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
                message: { type: String, maxlength: 500 }
            }],
            escalationEnabled: { type: Boolean, default: true }
        },
        high: {
            responseDeadlineDays: { type: Number, default: 7 },
            reminderSchedule: [{
                daysBeforeDeadline: { type: Number, required: true },
                notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
                message: { type: String, maxlength: 500 }
            }],
            escalationEnabled: { type: Boolean, default: true }
        },
        medium: {
            responseDeadlineDays: { type: Number, default: 14 },
            reminderSchedule: [{
                daysBeforeDeadline: { type: Number, required: true },
                notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
                message: { type: String, maxlength: 500 }
            }],
            escalationEnabled: { type: Boolean, default: true }
        },
        low: {
            responseDeadlineDays: { type: Number, default: 30 },
            reminderSchedule: [{
                daysBeforeDeadline: { type: Number, required: true },
                notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
                message: { type: String, maxlength: 500 }
            }],
            escalationEnabled: { type: Boolean, default: true }
        },
        escalationNotificationType: {
            type: String,
            enum: ['email', 'in_app', 'both'],
            default: 'both'
        }
    }
}, {
    timestamps: true
});

const TenantConfigFactory = (connection) => {
    if (connection.models.TenantConfig) {
        return connection.models.TenantConfig;
    }
    return connection.model('TenantConfig', TenantConfigSchema);
};

TenantConfigFactory.schema = TenantConfigSchema;

module.exports = TenantConfigFactory;
