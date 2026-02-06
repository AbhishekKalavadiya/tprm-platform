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
