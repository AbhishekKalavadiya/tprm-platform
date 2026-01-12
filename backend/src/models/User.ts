/**
 * =============================================================================
 * User Model - MongoDB Schema (TypeScript)
 * =============================================================================
 */

import mongoose, { Document, Model, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// =============================================================================
// TypeScript Interfaces
// =============================================================================
export interface IUser extends Document {
    tenantId: mongoose.Types.ObjectId;
    name: string;
    email: string;
    password: string;
    role: 'Administrator' | 'Collaborator' | 'Reviewer' | 'Assessor' | 'Business Owner' | 'Vendor' | 'Risk Manager' | 'Auditor';
    features: string[];
    isActive: boolean;
    vendorId?: mongoose.Types.ObjectId;
    resetPasswordToken?: string;
    resetPasswordExpire?: Date;
    lastLogin?: Date;
    createdAt: Date;
    updatedAt: Date;
    matchPassword(enteredPassword: string): Promise<boolean>;
    getSignedJwtToken(): string;
}

export interface IUserModel extends Model<IUser> {
    findByEmail(email: string): Promise<IUser | null>;
}

// =============================================================================
// User Schema Definition
// =============================================================================
const UserSchema = new Schema<IUser>({
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: [true, 'Tenant ID is required']
    },
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },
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
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters'],
        select: false
    },
    role: {
        type: String,
        enum: {
            values: ['Administrator', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner', 'Vendor', 'Risk Manager', 'Auditor'],
            message: '{VALUE} is not a valid role'
        },
        default: 'Collaborator'
    },
    features: {
        type: [String],
        default: []
    },
    isActive: {
        type: Boolean,
        default: true
    },
    vendorId: {
        type: Schema.Types.ObjectId,
        ref: 'Vendor',
        default: null
    },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    lastLogin: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// =============================================================================
// Pre-save Middleware - Hash password before saving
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
// Instance Methods
// =============================================================================
UserSchema.methods.matchPassword = async function (enteredPassword: string): Promise<boolean> {
    return await bcrypt.compare(enteredPassword, this.password);
};

UserSchema.methods.getSignedJwtToken = function (): string {
    return jwt.sign(
        {
            id: this._id,
            tenantId: this.tenantId,
            role: this.role
        },
        process.env.JWT_SECRET as string,
        { expiresIn: process.env.JWT_EXPIRE || '7d' } as jwt.SignOptions
    );
};

// =============================================================================
// Static Methods
// =============================================================================
UserSchema.statics.findByEmail = function (email: string): Promise<IUser | null> {
    return this.findOne({ email: email.toLowerCase() });
};

export default mongoose.model<IUser, IUserModel>('User', UserSchema);
