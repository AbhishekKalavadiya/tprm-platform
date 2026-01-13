/**
 * Check vendor users in the database
 */
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tprm_platform';
        await mongoose.connect(uri);

        const vendorUsers = await User.find({ role: 'Vendor', isActive: true });

        console.log('Vendor users found:', vendorUsers.length);
        vendorUsers.forEach(user => {
            console.log(`- ${user.email} (${user.name})`);
        });

        process.exit(0);
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
};

run();
