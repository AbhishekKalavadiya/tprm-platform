const mongoose = require('mongoose');
require('dotenv').config();

const { scanVendorInternal } = require('../src/modules/monitoring/services/cmScheduler');
const MasterTenantSchema = require('../src/modules/admin/models/MasterTenant');
const { getMasterConnection } = require('../config/masterDb');

// Mock req/res for standalone run
const runDebugScan = async (vendorName = 'HackerOne') => {
    console.log('--- STARTING DEBUG SCAN ---');
    try {
        // 1. Connect to Master to get Tenant
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.model('MasterTenant', MasterTenantSchema);

        // Assuming we are using the first active tenant found (usually the user's tenant)
        // Or hardcode the DB name if known. Based on logs: 'tprm_datafly' or 'tprm_acme-inc'
        // Let's try to find a tenant that has CM enabled.
        const tenant = await MasterTenant.findOne({ 'modules.cmEnabled': true });
        if (!tenant) {
            console.error('No CM-enabled tenant found.');
            return;
        }

        console.log(`Using Tenant DB: ${tenant.databaseName}`);

        // 2. Connect to Tenant DB
        const masterUri = process.env.MASTER_DB_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_master';
        // Handle different connection string formats (simple replacement for 'tprm_master' or 'tprm_platform')
        const baseUri = masterUri.substring(0, masterUri.lastIndexOf('/'));
        const tenantUri = `${baseUri}/${tenant.databaseName}`;

        console.log(`Connecting to: ${tenantUri}`);
        const tenantConn = await mongoose.createConnection(tenantUri).asPromise();
        console.log('Connected to Tenant DB');

        // 3. Find Vendor
        const CMVendorFactory = require('../src/modules/monitoring/models/CMVendor');
        const CMVendor = CMVendorFactory(tenantConn);

        // List all vendors for debug
        const allVendors = await CMVendor.find({});
        console.log('Available Vendors:', allVendors.map(v => `${v.name} (${v.primaryDomain})`));

        // Case insensitive search by Name OR Domain
        const vendor = await CMVendor.findOne({
            $or: [
                { name: { $regex: new RegExp(vendorName, 'i') } },
                { primaryDomain: { $regex: new RegExp(vendorName, 'i') } }
            ]
        });

        if (!vendor) {
            console.error(`Vendor "${vendorName}" not found in ${tenant.databaseName}`);
            await tenantConn.close();
            return;
        }

        console.log(`Found Vendor: ${vendor.name} (${vendor.primaryDomain})`);

        // 4. Force Enable Connectors (Just in case)
        const CMTenantConnectorFactory = require('../src/modules/integration/models/CMTenantConnector');
        const CMTenantConnector = CMTenantConnectorFactory(tenantConn);

        // Log status of connectors
        const connectors = await CMTenantConnector.find({});
        console.log('Connector Statuses:');
        connectors.forEach(c => console.log(` - ${c.connectorKey}: ${c.status}`));

        // 5. Run Scan
        console.log('\n--- EXECUTING SCAN LOGIC ---');
        const result = await scanVendorInternal(vendor, tenantConn);

        console.log('\n--- RESULT ---');
        console.log('Findings Count:', result.findingsCount);
        console.log('Total Findings:', result.totalCount);
        console.log('New Risk Score:', result.score);

        // 6. Inspect Findings
        const CMFindingFactory = require('../src/modules/monitoring/models/CMFinding');
        const CMFinding = CMFindingFactory(tenantConn);
        const findings = await CMFinding.find({ vendorId: vendor._id }).sort({ observedAt: -1 });

        console.log('\n--- FINDINGS DETAILS ---');
        findings.forEach(f => {
            console.log(`[${f.type}] ${f.source?.sourceName || 'Unknown'} (${f.severity}) - ${f.title}`);
            if (f.complianceTags?.length) console.log(`   -> Compliance: ${f.complianceTags.join(', ')}`);
        });

        await tenantConn.close();

    } catch (err) {
        console.error('Debug Script Failed:', err);
    }
};

runDebugScan(process.argv[2]);
