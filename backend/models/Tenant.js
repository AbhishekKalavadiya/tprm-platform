/**
 * =============================================================================
 * Tenant Model - MongoDB Schema
 * =============================================================================
 * 
 * Represents a company/organization using the platform.
 * Each tenant has isolated data - users, vendors, assessments, etc.
 * This enables multi-tenancy where multiple companies can use the same
 * platform instance without seeing each other's data.
 * =============================================================================
 */

const mongoose = require('mongoose');

// =============================================================================
// Tenant Schema Definition
// =============================================================================
const TenantSchema = new mongoose.Schema({
    // Company/Organization name
    name: {
        type: String,
        required: [true, 'Company name is required'],
        trim: true,
        maxlength: [200, 'Company name cannot exceed 200 characters']
    },

    // Unique slug for the tenant (used in URLs, etc.)
    slug: {
        type: String,
        unique: true,
        lowercase: true,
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

    // Company address
    address: {
        street: String,
        city: String,
        state: String,
        country: String,
        zipCode: String
    },

    // Subscription/Plan settings (for future use)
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
        // Default assessment reminder days
        reminderDays: {
            type: Number,
            default: 7
        },
        // Auto-send reminders
        autoReminders: {
            type: Boolean,
            default: true
        },
        // Require document uploads for assessments
        requireDocuments: {
            type: Boolean,
            default: false
        }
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
    }
}, {
    timestamps: true
});

// =============================================================================
// Pre-save Middleware - Generate slug from company name
// =============================================================================
TenantSchema.pre('save', function (next) {
    if (!this.slug) {
        // Create slug from company name
        // e.g., "Acme Corporation" -> "acme-corporation"
        this.slug = this.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')  // Replace non-alphanumeric with hyphens
            .replace(/^-+|-+$/g, '');      // Remove leading/trailing hyphens
    }
    next();
});

// =============================================================================
// Virtual Properties
// =============================================================================

// Get all users for this tenant
TenantSchema.virtual('users', {
    ref: 'User',
    localField: '_id',
    foreignField: 'tenantId'
});

// Get all vendors for this tenant
TenantSchema.virtual('vendors', {
    ref: 'Vendor',
    localField: '_id',
    foreignField: 'tenantId'
});

// Enable virtuals in JSON output
TenantSchema.set('toJSON', { virtuals: true });
TenantSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Tenant', TenantSchema);
