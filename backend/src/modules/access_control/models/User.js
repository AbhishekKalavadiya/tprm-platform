/**
 * =============================================================================
 * User Model (Access Control Module)
 * =============================================================================
 * 
 * Factory function to register User model on a specific Tenant Connection.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
    // User's full name
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },

    // Email - Used for login (must be unique within tenant database)
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true, // Unique index scoped to this tenant DB
        lowercase: true,
        trim: true,
        match: [
            /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
            'Please provide a valid email address'
        ]
    },

    // Password - Will be hashed before saving
    password: {
        type: String,
        required: false, // Optional initially for users created via Super Admin invite
        minlength: [6, 'Password must be at least 6 characters'],
        select: false  // Don't include password in queries by default
    },

    // User Role - Determines permissions and dashboard view
    role: {
        type: String,
        enum: {
            values: ['Administrator', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner', 'Vendor', 'Risk Manager', 'Auditor', 'Business Manager'],
            message: '{VALUE} is not a valid role'
        },
        default: 'Collaborator'
    },

    // Feature-Based Access Control
    features: {
        type: [String],
        default: []
    },

    // Notification Preferences (per-channel, per-category opt-in/out)
    notificationPreferences: {
        email: {
            enabled: { type: Boolean, default: true },
            riskRemediation: { type: Boolean, default: true },
            slaReminders: { type: Boolean, default: true },
            escalation: { type: Boolean, default: true },
            evidence: { type: Boolean, default: true }
        },
        inApp: {
            enabled: { type: Boolean, default: true },
            riskRemediation: { type: Boolean, default: true },
            slaReminders: { type: Boolean, default: true },
            escalation: { type: Boolean, default: true },
            evidence: { type: Boolean, default: true }
        }
    },

    // Account status
    isActive: {
        type: Boolean,
        default: true
    },

    // For vendor users - link to their vendor profile
    // Note: We use Schema.Types.ObjectId but we don't hard-link 'ref' here
    // because the 'Vendor' model might be registered on the same connection dynamically.
    // However, Mongoose is usually smart enough if keys match.
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        default: null
    },

    // Password reset token
    resetPasswordToken: String,
    resetPasswordExpire: Date,

    // Account activation token
    activationToken: String,
    activationExpires: Date,

    // Last login timestamp
    lastLogin: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// =============================================================================
// Middleware
// =============================================================================

UserSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// =============================================================================
// Methods
// =============================================================================

UserSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// =============================================================================
// Model Factory Export
// =============================================================================

/**
 * Register and return the User model on the given connection.
 * prevents OverwriteModelError if already registered.
 * 
 * @param {import('mongoose').Connection} connection 
 * @returns {import('mongoose').Model}
 */
const UserFactory = (connection) => {
    if (connection.models.User) {
        return connection.models.User;
    }
    return connection.model('User', UserSchema);
};

UserFactory.schema = UserSchema;

module.exports = UserFactory;
