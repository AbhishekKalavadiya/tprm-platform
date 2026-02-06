/**
 * =============================================================================
 * Master Tenant Model
 * =============================================================================
 * Stores tenant metadata in the master database.
 * This model lives in the master DB and contains information about
 * all tenants and their respective database connections.
 */

const mongoose = require('mongoose');

const MasterTenantSchema = new mongoose.Schema({
    // Company/Organization name
    name: {
        type: String,
        required: [true, 'Company name is required'],
        trim: true,
        maxlength: [200, 'Company name cannot exceed 200 characters']
    },

    // Unique slug for the tenant (used in database name)
    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    // Name of tenant's dedicated database
    databaseName: {
        type: String,
        required: true,
        unique: true
    },

    // Full database connection URI
    databaseUri: {
        type: String,
        required: true
    },

    // Company contact information
    contactEmail: {
        type: String,
        required: [true, 'Contact email is required'],
        lowercase: true,
        trim: true
    },

    contactPhone: {
        type: String,
        trim: true
    },

    // Company description
    description: {
        type: String,
        maxlength: [1000, 'Description cannot exceed 1000 characters']
    },

    // Industry type
    industry: {
        type: String,
        enum: [
            'Technology',
            'Finance',
            'Healthcare',
            'Manufacturing',
            'Retail',
            'Government',
            'Education',
            'Other'
        ],
        default: 'Other'
    },

    // Company address
    address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },

    // Subscription/Plan settings
    subscription: {
        plan: {
            type: String,
            enum: ['Free', 'Basic', 'Professional', 'Enterprise'],
            default: 'Free'
        },
        maxUsers: {
            type: Number,
            default: 10
        },
        maxVendors: {
            type: Number,
            default: 50
        }
    },

    // Tenant settings
    settings: {
        reminderDays: {
            type: Number,
            default: 7
        },
        autoReminders: {
            type: Boolean,
            default: true
        },
        requireDocuments: {
            type: Boolean,
            default: false
        }
    },

    // Module Enablement - CM & TPRM Feature Flags
    modules: {
        // TPRM Module (enabled by default for existing tenants)
        tprmEnabled: {
            type: Boolean,
            default: true
        },

        // CM Module (disabled by default, requires subscription)
        cmEnabled: {
            type: Boolean,
            default: false
        },

        // CM Tier (only relevant if cmEnabled = true)
        cmTier: {
            type: String,
            enum: ['starter', 'growth', 'enterprise'],
            default: null
        },

        // CM Start Date (when CM was enabled)
        cmStartDate: {
            type: Date,
            default: null
        }
    },

    // Data Element Options - Used for vendor classification
    dataElementOptions: {
        type: [String],
        default: ['PII', 'PHI', 'PCI-DSS', 'Financial Data', 'Intellectual Property']
    },

    // Tenant status
    isActive: {
        type: Boolean,
        default: true
    },

    // Logo URL
    logoUrl: {
        type: String,
        default: null
    },

    // First admin user info (for reference)
    adminEmail: {
        type: String
    },

    // Database creation timestamp
    databaseCreatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Pre-save middleware - Generate slug and database name
MasterTenantSchema.pre('save', function (next) {
    if (!this.slug) {
        // Create slug from company name
        this.slug = this.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    if (!this.databaseName) {
        this.databaseName = `tprm_${this.slug}`;
    }

    if (!this.databaseUri) {
        const baseUri = process.env.TENANT_DB_BASE_URI || 'mongodb://localhost:27017/';
        this.databaseUri = `${baseUri}${this.databaseName}`;
    }

    next();
});

/**
 * Get tenant by database name
 */
MasterTenantSchema.statics.findByDatabaseName = function (databaseName) {
    return this.findOne({ databaseName, isActive: true });
};

/**
 * Get tenant by slug
 */
MasterTenantSchema.statics.findBySlug = function (slug) {
    return this.findOne({ slug, isActive: true });
};

module.exports = MasterTenantSchema;
