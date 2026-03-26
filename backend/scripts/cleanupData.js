/**
 * =============================================================================
 * Database Cleanup Script - Keep Tenants & Users, Clear Everything Else
 * =============================================================================
 */

require('dotenv').config();
const mongoose = require('mongoose');

const MASTER_DB_URI = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';
const MasterTenantSchema = require('../src/modules/admin/models/MasterTenant');

async function cleanup() {
    try {
        // 1. Connect to master DB
        const masterConn = await mongoose.createConnection(MASTER_DB_URI).asPromise();
        console.log('Connected to Master Database');

        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);
        const tenants = await MasterTenant.find({});
        console.log(`Found ${tenants.length} tenant(s):`);
        tenants.forEach(t => console.log(`  - ${t.name} (db: ${t.databaseName})`));

        // 2. For each tenant, clear data collections
        for (const tenant of tenants) {
            console.log(`\nCleaning tenant: ${tenant.name} (${tenant.databaseName})`);

            let tenantConn;
            try {
                tenantConn = await mongoose.createConnection(`mongodb://localhost:27017/${tenant.databaseName}`).asPromise();
            } catch (connErr) {
                console.log(`  Could not connect to ${tenant.databaseName}, skipping...`);
                continue;
            }

            // Get all collection names in this tenant DB
            const collections = await tenantConn.db.listCollections().toArray();
            const collectionNames = collections.map(c => c.name);
            console.log(`  Collections: ${collectionNames.join(', ')}`);

            // Collections to KEEP
            const keepCollections = ['users'];

            // Clear every collection EXCEPT users
            for (const colName of collectionNames) {
                if (keepCollections.includes(colName)) {
                    const count = await tenantConn.db.collection(colName).countDocuments();
                    console.log(`  KEEPING "${colName}" (${count} docs)`);
                } else {
                    try {
                        const count = await tenantConn.db.collection(colName).countDocuments();
                        if (count > 0) {
                            await tenantConn.db.collection(colName).deleteMany({});
                            console.log(`  CLEARED "${colName}" (${count} docs removed)`);
                        } else {
                            console.log(`  SKIPPED "${colName}" (empty)`);
                        }
                    } catch (e) {
                        console.log(`  ERROR clearing "${colName}": ${e.message}`);
                    }
                }
            }

            await tenantConn.close();
        }

        // 3. Summary
        console.log('\n========================================');
        console.log('Database cleanup complete!');
        console.log('Kept: MasterTenants, Users');
        console.log('Cleared: Everything else');
        console.log('========================================\n');

        await masterConn.close();
        process.exit(0);
    } catch (error) {
        console.error('Cleanup error:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

cleanup();
