const mongoose = require('mongoose');
const { getMasterConnection } = require('../config/masterDb');

// Mock Tenant ID
const tenantId = '67936a5a04467bd293e62df9'; // Use valid tenant ID from previous steps

const run = async () => {
    try {
        await mongoose.connect('mongodb://localhost:27017/tprm_master');
        console.log('Connected to Master DB');

        const MasterTenant = mongoose.connection.useDb('tprm_master').model('MasterTenant', new mongoose.Schema({
            name: String, databaseName: String
        }));

        const tenants = await MasterTenant.find();

        for (const tenant of tenants) {
            console.log(`\n--- Tenant: ${tenant.name} ---`);
            const tenantDb = mongoose.connection.useDb(tenant.databaseName);

            const User = tenantDb.model('User', new mongoose.Schema({
                name: String, email: String, role: String
            }));
            const Notification = tenantDb.model('Notification', new mongoose.Schema({
                recipient: mongoose.Schema.Types.ObjectId,
                tenantId: mongoose.Schema.Types.ObjectId,
                title: String,
                message: String,
                isRead: Boolean
            }, { timestamps: true }));

            const users = await User.find({ isActive: true });
            console.log(`Found ${users.length} active users.`);

            // 1. Send Test Notification
            console.log('Generating test notifications...');
            const notifications = users.map(u => ({
                recipient: u._id,
                tenantId: tenant._id,
                title: 'System Verification',
                message: `Test notification for ${u.role}`,
                isRead: false,
                createdAt: new Date(),
                updatedAt: new Date()
            }));

            if (notifications.length > 0) {
                await Notification.insertMany(notifications);
                console.log(`Successfully created ${notifications.length} notifications.`);
            }

            // 2. Verify existence
            console.log('Verifying delivery...');
            for (const u of users) {
                const count = await Notification.countDocuments({ recipient: u._id, title: 'System Verification' });
                console.log(`User ${u.email} (${u.role}): ${count > 0 ? '✅ Received' : '❌ FAILED'}`);
            }
        }

    } catch (err) {
        console.error(err);
    } finally {
        await mongoose.disconnect();
    }
};

run();
