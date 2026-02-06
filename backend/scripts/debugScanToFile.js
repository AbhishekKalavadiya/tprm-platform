const mongoose = require('mongoose');
require('dotenv').config();
const fs = require('fs');

const { scanVendorInternal } = require('../src/modules/monitoring/services/cmScheduler');
const MasterTenantSchema = require('../src/modules/admin/models/MasterTenant');
const { getMasterConnection } = require('../config/masterDb');

const runDebugScan = async (vendorName = 'HackerOne') => {
    console.log('--- STARTING DEBUG SCAN TO FILE ---');
    let logBuffer = '';
    const log = (msg) => { console.log(msg); logBuffer += msg + '\n'; };

    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        const tenants = await MasterTenant.find({ 'modules.cmEnabled': true });
        if (!tenants.length) {
            log('No CM-enabled tenants found.');
            return;
        }

        let vendor = null;
        let tenantConn = null;

        for (const tenant of tenants) {
            log(`Checking Tenant DB: ${tenant.databaseName}`);

            const masterUri = process.env.MASTER_DB_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_master';
            const baseUri = masterUri.substring(0, masterUri.lastIndexOf('/'));
            const tenantUri = `${baseUri}/${tenant.databaseName}`;

            const conn = await mongoose.createConnection(tenantUri).asPromise();
            const CMVendorFactory = require('../src/modules/monitoring/models/CMVendor');
            const CMVendor = CMVendorFactory(conn);

            const found = await CMVendor.findOne({
                $or: [
                    { name: { $regex: new RegExp(vendorName, 'i') } },
                    { primaryDomain: { $regex: new RegExp(vendorName, 'i') } }
                ]
            });

            if (found) {
                vendor = found;
                tenantConn = conn;
                log(`FOUND Vendor in ${tenant.databaseName}: ${vendor.name}`);
                break;
            } else {
                await conn.close();
            }
        }

        if (!vendor) {
            log(`Vendor "${vendorName}" not found in any tenant.`);
            return;
        }

        log(`Found Vendor: ${vendor.name} (${vendor.primaryDomain})`);

        log('\n--- EXECUTING SCAN LOGIC ---');
        const result = await scanVendorInternal(vendor, tenantConn);

        log('\n--- RESULT ---');
        log(`Findings Count: ${result.findingsCount}`);
        log(`Total Findings: ${result.totalCount}`);
        log(`New Risk Score: ${result.score}`);

        const CMFindingFactory = require('../src/modules/monitoring/models/CMFinding');
        const CMFinding = CMFindingFactory(tenantConn);
        const findings = await CMFinding.find({ vendorId: vendor._id }).sort({ observedAt: -1 });

        log('\n--- DETAILED FINDINGS ---');
        findings.forEach(f => {
            log(`[${f.type}] ${f.source?.sourceName || 'Unknown'} (${f.severity}) - ${f.title}`);
            if (f.complianceTags?.length) log(`   -> Compliance: ${f.complianceTags.join(', ')}`);
        });

        fs.writeFileSync('scripts/debug_output.txt', logBuffer);
        console.log('Results written to scripts/debug_output.txt');

        await tenantConn.close();

    } catch (err) {
        console.error('Debug Script Failed:', err);
    }
};

runDebugScan(process.argv[2]);
