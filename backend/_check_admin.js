const mongoose = require('mongoose');
const MasterTenantSchema = require('./src/modules/admin/models/MasterTenant');
const UserFactory = require('./src/modules/access_control/models/User');
require('dotenv').config();

const DB_NAMES = ['tprm_platform', 'tprm_master'];

async function checkAdmin() {
    try {
        for (const dbName of DB_NAMES) {
            const uri = `mongodb://localhost:27017/${dbName}`;
            console.log(`\n--- Checking Potential Master DB: ${dbName} ---`);
            const masterConn = await mongoose.createConnection(uri).asPromise();
            const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

            const tenants = await MasterTenant.find({});
            console.log(`Found ${tenants.length} tenants.`);

            for (const tenant of tenants) {
                console.log(`\n  Checking Tenant: ${tenant.name} (${tenant.slug})`);
                console.log(`  Database: ${tenant.databaseName}`);

                try {
                    const tenantConn = await mongoose.createConnection(tenant.databaseUri).asPromise();
                    const User = UserFactory(tenantConn);

                    const user = await User.findOne({ email: 'admin@acme.com' }).select('+password');
                    if (user) {
                        console.log(`  ✅ Found user!`);
                        console.log(`     ID: ${user._id}`);
                        console.log(`     Role: ${user.role}`);
                        console.log(`     IsActive: ${user.isActive}`);
                    } else {
                        console.log(`  ❌ User not found in this tenant.`);
                        // List some users to see what's there
                        const users = await User.find({}).limit(5);
                        console.log(`     Existing users (up to 5): ${users.map(u => u.email).join(', ') || 'None'}`);
                    }
                    await tenantConn.close();
                } catch (err) {
                    console.error(`     Error connecting to tenant DB: ${err.message}`);
                }
            }
            await masterConn.close();
        }

        console.log('\nCheck complete.');
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkAdmin();
