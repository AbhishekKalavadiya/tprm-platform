/**
 * =============================================================================
 * Custom Attribute Model - MongoDB Schema
 * =============================================================================
 * 
 * Defines custom attributes/fields that can be added to Vendors, Assessments,
 * and other entities. Supports multiple response types similar to OneTrust.
 * 
 * Response Types:
 * - Text: Free-form input (up to 1,000 chars)
 * - TextArea: Longer descriptions (up to 4,000 chars)
 * - SingleSelect: Choose one option from a list
 * - MultiSelect: Choose multiple options from a list
 * - Date: Date picker
 * - DateTime: Date and time picker
 * - Number: Numerical value
 * - Formula: Calculated field (references other attributes or formulas)
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Custom Attribute Schema
// =============================================================================
const CustomAttributeSchema = new mongoose.Schema({
    // Unique key identifier (auto-generated or custom)
    key: {
        type: String,
        required: [true, 'Attribute key is required'],
        trim: true,
        uppercase: true,
        match: [/^[A-Z0-9_]+$/, 'Key must contain only uppercase letters, numbers, and underscores']
    },

    // Display name
    name: {
        type: String,
        required: [true, 'Attribute name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },

    // Description
    description: {
        type: String,
        maxlength: [500, 'Description cannot exceed 500 characters']
    },

    // Response type (field type)
    responseType: {
        type: String,
        enum: ['Text', 'TextArea', 'SingleSelect', 'MultiSelect', 'Date', 'DateTime', 'Number', 'Formula'],
        required: [true, 'Response type is required']
    },

    // Options for SingleSelect and MultiSelect types
    options: [{
        label: { type: String, required: true },
        value: { type: String, required: true },
        color: { type: String, default: '#6b7280' }
    }],

    // Source: System (built-in) or Custom (user-created)
    source: {
        type: String,
        enum: ['System', 'Custom'],
        default: 'Custom'
    },

    // Status: Active or Inactive
    status: {
        type: String,
        enum: ['Active', 'Inactive'],
        default: 'Active'
    },

    // Entity type this attribute applies to (Vendor only)
    entityType: {
        type: String,
        enum: ['Vendor'],
        default: 'Vendor'
    },

    // Group reference for categorization
    group: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AttributeGroup'
    },

    // Formula configuration (for Formula type)
    formulaConfig: {
        // Reference to existing risk formula (optional)
        riskFormulaId: {
            type: mongoose.Schema.Types.ObjectId
        },
        // Or inline expression
        expression: String,
        // Variables used
        variables: [{
            id: String,
            type: { type: String, enum: ['Attribute', 'Formula', 'System'] },
            label: String
        }]
    },

    // Validation rules
    validation: {
        required: { type: Boolean, default: false },
        minLength: Number,
        maxLength: Number,
        min: Number,
        max: Number,
        pattern: String
    },

    // Display order within group
    order: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

// Pre-validation hook to auto-generate key from name if missing
CustomAttributeSchema.pre('validate', function (next) {
    if (this.name && !this.key) {
        // Generate key: slugify, uppercase, remove non-alphanumeric except underscore
        this.key = this.name
            .trim()
            .toUpperCase()
            .replace(/\s+/g, '_')
            .replace(/[^A-Z0-9_]/g, '');
    } else if (this.key) {
        this.key = this.key.trim().toUpperCase();
    }
    next();
});

// Index for unique key (tenant isolation is at database level)
CustomAttributeSchema.index({ key: 1 }, { unique: true });

// =============================================================================
// Attribute Group Schema
// =============================================================================
const AttributeGroupSchema = new mongoose.Schema({
    // Group name
    name: {
        type: String,
        required: [true, 'Group name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },

    // Description
    description: {
        type: String,
        maxlength: [300, 'Description cannot exceed 300 characters']
    },

    // Entity type this group applies to
    entityType: {
        type: String,
        enum: ['Vendor', 'Assessment', 'All'],
        default: 'Vendor'
    },

    // Display order
    order: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

// Index for unique name per entity (tenant isolation is at database level)
AttributeGroupSchema.index({ name: 1, entityType: 1 }, { unique: true });

const CustomAttributeFactory = (connection) => {
    if (connection.models.CustomAttribute) {
        return connection.models.CustomAttribute;
    }
    return connection.model('CustomAttribute', CustomAttributeSchema);
};

const AttributeGroupFactory = (connection) => {
    if (connection.models.AttributeGroup) {
        return connection.models.AttributeGroup;
    }
    return connection.model('AttributeGroup', AttributeGroupSchema);
};

CustomAttributeFactory.schema = CustomAttributeSchema;
AttributeGroupFactory.schema = AttributeGroupSchema;

module.exports = {
    CustomAttribute: CustomAttributeFactory,
    AttributeGroup: AttributeGroupFactory
};
