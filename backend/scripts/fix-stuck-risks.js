/**
 * Fix stuck risks in tenant databases.
 */
const mongoose = require('mongoose');
require('dotenv').config();

async function fix() {
    const masterUri = process.env.MASTER_DB_URI || 'mongodb://localhost:27017/tprm_master';
    const conn = await mongoose.createConnection(masterUri).asPromise();
    console.log('Connected to master DB');

    const collections = await conn.db.listCollections().toArray();
    console.log('Master collections:', collections.map(c => c.name).join(', '));

    const tenants = await conn.db.collection('mastertenants').find({}).toArray();
    console.log('Tenants found:', tenants.length);

    for (const tenant of tenants) {
        console.log(`\n--- Tenant: ${tenant.name} (DB: ${tenant.databaseName}) ---`);
        const tConn = await mongoose.createConnection(`mongodb://localhost:27017/${tenant.databaseName}`).asPromise();
        
        const risks = await tConn.db.collection('risks').find({}).toArray();
        console.log('  Total risks:', risks.length);
        
        risks.forEach(r => {
            console.log(`  ${r.riskId} | status: ${r.currentStatus} | approval: ${r.adminApprovalStatus} | visible: ${r.visibleToVendor}`);
        });

        const result = await tConn.db.collection('risks').updateMany(
            { adminApprovalStatus: 'Approved', currentStatus: 'Identified' },
            { $set: { currentStatus: 'Awaiting Vendor Response', visibleToVendor: true } }
        );
        if (result.modifiedCount > 0) {
            console.log(`  ✅ Fixed ${result.modifiedCount} risks -> Awaiting Vendor Response`);
        }

        await tConn.close();
    }

    await conn.close();
    console.log('\nDone');
}

fix().catch(err => { console.error(err); process.exit(1); });
