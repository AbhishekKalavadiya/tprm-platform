const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tprm_platform';
        console.log(`Connecting to: ${uri}`);
        await mongoose.connect(uri);

        // Find the inactive ASD user and fix their email if it's not already fixed
        const users = await User.find({ email: /asd@acme.com/i, isActive: false });

        for (const user of users) {
            if (!user.email.startsWith('deleted_')) {
                console.log(`Fixing legacy deleted user: ${user.email}`);
                user.email = `deleted_${Date.now()}_${user.email}`;
                await user.save();
                console.log(`Renamed to: ${user.email}`);
            }
        }

        console.log('Cleanup complete');
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

run();
