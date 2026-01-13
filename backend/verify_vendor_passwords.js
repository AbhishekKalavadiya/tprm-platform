/**
 * Verify vendor password update
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');

const VENDOR_PASSWORD = 'passwrd123';

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tprm_platform';
        await mongoose.connect(uri);

        const vendorUsers = await User.find({ role: 'Vendor', isActive: true }).select('+password');

        console.log('\nVerifying vendor user passwords:\n');

        for (const user of vendorUsers) {
            const isMatch = await bcrypt.compare(VENDOR_PASSWORD, user.password);
            const status = isMatch ? '✅ CORRECT' : '❌ MISMATCH';
            console.log(`${status} - ${user.email}`);
        }

        console.log(`\nAll vendor users should be able to login with: ${VENDOR_PASSWORD}\n`);

        process.exit(0);
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
};

run();
