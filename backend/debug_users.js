const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tprm_platform';
        console.log(`Connecting to: ${uri}`);
        await mongoose.connect(uri);
        console.log('Connected to DB');

        const users = await User.find({}).select('name email role isActive');
        console.log('--- ALL USERS ---');
        users.forEach(u => {
            console.log(`Name: ${u.name}, Email: ${u.email}, Role: '${u.role}', Active: ${u.isActive}`);
        });

        // specific check for ASD
        const asdUser = users.find(u => u.name.includes('ASD') || u.name.includes('asd'));
        if (asdUser) {
            console.log('\n--- FOUND ASD USER ---');
            console.log(asdUser);
        } else {
            console.log('\n--- ASD USER NOT FOUND ---');
        }

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

run();
