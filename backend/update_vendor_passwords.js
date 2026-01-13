/**
 * =============================================================================
 * Update Vendor User Passwords Migration Script
 * =============================================================================
 * This script updates all existing vendor users' passwords to 'passwrd123'
 * for easier testing without email dependency.
 * 
 * Usage: node update_vendor_passwords.js
 */

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');

const VENDOR_PASSWORD = 'passwrd123';

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tprm_platform';
        console.log(`\n${'='.repeat(60)}`);
        console.log('🔐 VENDOR PASSWORD MIGRATION SCRIPT');
        console.log('='.repeat(60));
        console.log(`Connecting to: ${uri}\n`);

        await mongoose.connect(uri);
        console.log('✅ Connected to database\n');

        // Find all active vendor users
        const vendorUsers = await User.find({
            role: 'Vendor',
            isActive: true
        });

        if (vendorUsers.length === 0) {
            console.log('ℹ️  No active vendor users found');
            process.exit(0);
        }

        console.log(`Found ${vendorUsers.length} active vendor user(s):\n`);

        // Update each vendor user's password
        let updatedCount = 0;
        for (const user of vendorUsers) {
            try {
                console.log(`  → Updating: ${user.email}`);

                // Set new password (will be hashed by pre-save hook)
                user.password = VENDOR_PASSWORD;
                await user.save();

                updatedCount++;
                console.log(`    ✅ Updated successfully`);
            } catch (err) {
                console.error(`    ❌ Error updating ${user.email}:`, err.message);
            }
        }

        console.log(`\n${'='.repeat(60)}`);
        console.log('📊 MIGRATION SUMMARY');
        console.log('='.repeat(60));
        console.log(`Total vendor users found: ${vendorUsers.length}`);
        console.log(`Successfully updated: ${updatedCount}`);
        console.log(`Failed: ${vendorUsers.length - updatedCount}`);
        console.log(`\n✅ All vendor users can now login with password: ${VENDOR_PASSWORD}`);
        console.log('='.repeat(60) + '\n');

        process.exit(0);
    } catch (err) {
        console.error('\n❌ Migration failed:', err);
        process.exit(1);
    }
};

run();
