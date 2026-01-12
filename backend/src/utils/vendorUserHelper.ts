/**
 * =============================================================================
 * Vendor User Helper - Auto-create vendor users for assessments
 * =============================================================================
 */

import User from '../models/User';
import crypto from 'crypto';

/**
 * Create or get existing vendor user
 * @param vendor - Vendor document
 * @param tenantId - Tenant ID
 * @returns Object with user, isNew flag, and tempPassword if new
 */
export const createOrGetVendorUser = async (vendor: any, tenantId: string) => {
    // Check if vendor user already exists
    let vendorUser = await User.findOne({
        email: vendor.contactEmail,
        tenantId,
        role: 'Vendor'
    });

    if (vendorUser) {
        return { user: vendorUser, isNew: false };
    }

    // Generate secure temporary password (16 character hex)
    const tempPassword = crypto.randomBytes(8).toString('hex');

    // Create new vendor user
    vendorUser = await User.create({
        name: vendor.contactName,
        email: vendor.contactEmail,
        password: tempPassword, // Will be hashed by pre-save hook
        role: 'Vendor',
        tenantId,
        vendorId: vendor._id,
        isActive: true,
        features: ['dashboard_view', 'assessments_view', 'assessments_manage']
    });

    console.log(`✅ Created vendor user: ${vendor.contactEmail}`);

    return { user: vendorUser, isNew: true, tempPassword };
};

export default createOrGetVendorUser;
