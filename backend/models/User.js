/**
 * =============================================================================
 * User Model - MongoDB Schema
 * =============================================================================
 * 
 * Defines the User schema for authentication and role-based access control.
 * 
 * Roles:
 * - Administrator: Full system access
 * - Risk Manager: Create/edit assessments, manage vendors
 * - Reviewer: Review and approve/reject assessments
 * - Collaborator: Comment on assigned assessments
 * - Vendor: External user, completes questionnaires
 * - Auditor: Read-only access to logs and reports
 * =============================================================================
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// =============================================================================
// User Schema Definition
// =============================================================================
const UserSchema = new mongoose.Schema({
    // Tenant ID - For multi-tenancy support
    // Each company (tenant) has isolated data
    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },

    // User's full name
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },

    // Email - Used for login (must be unique within tenant)
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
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
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters'],
        select: false  // Don't include password in queries by default
    },

    // User Role - Determines permissions and dashboard view
    role: {
        type: String,
        enum: {
            values: ['Administrator', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner', 'Vendor', 'Risk Manager', 'Auditor'],
            message: '{VALUE} is not a valid role'
        },
        default: 'Collaborator'
    },

    // Feature-Based Access Control
    // If populated, these specific features override/augment role defaults.
    // If empty, the system falls back to standard Role-based permissions.
    features: {
        type: [String],
        default: []
    },

    // Account status
    isActive: {
        type: Boolean,
        default: true
    },

    // For vendor users - link to their vendor profile
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        default: null
    },

    // Password reset token (for forgot password feature)
    resetPasswordToken: String,
    resetPasswordExpire: Date,

    // Last login timestamp
    lastLogin: {
        type: Date,
        default: null
    }
}, {
    // Automatically add createdAt and updatedAt fields
    timestamps: true
});

// =============================================================================
// Pre-save Middleware - Hash password before saving
// =============================================================================
// =============================================================================
// Pre-save Middleware - Hash password before saving
// =============================================================================
UserSchema.pre('save', async function (next) {
    // Only hash password if it's new or modified
    if (!this.isModified('password')) {
        return next();
    }

    // Generate salt (10 rounds is a good balance of security and speed)
    const salt = await bcrypt.genSalt(10);

    // Hash the password with the salt
    this.password = await bcrypt.hash(this.password, salt);

    next();
});

// =============================================================================
// Instance Methods
// =============================================================================

/**
 * Compare entered password with hashed password in database
 * @param {string} enteredPassword - Plain text password to compare
 * @returns {boolean} - True if passwords match
 */
UserSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

/**
 * Generate JWT token for authentication
 * @returns {string} - Signed JWT token
 */
UserSchema.methods.getSignedJwtToken = function () {
    return jwt.sign(
        {
            id: this._id,
            tenantId: this.tenantId,
            role: this.role
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );
};

// =============================================================================
// Static Methods
// =============================================================================

/**
 * Find user by email within a specific tenant
 * @param {string} email - User's email
 * @param {string} tenantId - Tenant ID
 * @returns {User} - User document
 */
UserSchema.statics.findByEmail = function (email) {
    return this.findOne({ email: email.toLowerCase() });
};

// Export the model
module.exports = mongoose.model('User', UserSchema);
