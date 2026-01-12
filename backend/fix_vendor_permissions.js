/**
 * Fix Vendor User Permissions
 * Run this script to update existing vendor users with correct permissions
 */

const mongoose = require('mongoose');
const User = require('./models/User');

async function fixVendorPermissions() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_platform');
        console.log('✅ Connected to MongoDB');

        // Find all vendor users
        const vendorUsers = await User.find({ role: 'Vendor' });
        console.log(`Found ${vendorUsers.length} vendor users`);

        // Update each vendor user's features
        for (const user of vendorUsers) {
            const correctFeatures = ['dashboard_view', 'assessments_view', 'assessments_manage'];

            // Check if already has correct features
            const hasCorrectFeatures = correctFeatures.every(f => user.features.includes(f));

            if (!hasCorrectFeatures) {
                user.features = correctFeatures;
                await user.save();
                console.log(`✅ Updated permissions for vendor user: ${user.email}`);
            } else {
                console.log(`✓ ${user.email} already has correct permissions`);
            }
        }

        console.log('\n✅ All vendor users updated successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

fixVendorPermissions();
