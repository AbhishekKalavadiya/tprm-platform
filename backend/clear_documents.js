require('dotenv').config();
const mongoose = require('mongoose');
const { getMasterConnection } = require('./config/masterDb');
const { getTenantConnection } = require('./config/dbManager');

async function clearDocuments() {
    try {
        console.log("Connecting to Master DB...");
        const masterDb = await getMasterConnection();
        const TenantSchema = require('./src/modules/admin/models/MasterTenant');
        const Tenant = masterDb.model('Tenant', TenantSchema);
        const tenants = await Tenant.find({ isActive: true });
        
        console.log(`Found ${tenants.length} active tenants.`);
        let totalDeleted = 0;
        
        for (const tenant of tenants) {
            console.log(`Clearing documents for tenant ${tenant.databaseName}...`);
            const tenantDb = await getTenantConnection(tenant.databaseName);
            const SanitizedDocument = require('./src/modules/llm_validation/models/SanitizedDocument')(tenantDb);
            const ValidationJob = require('./src/modules/llm_validation/models/ValidationJob')(tenantDb);
            
            const res = await SanitizedDocument.deleteMany({});
            await ValidationJob.deleteMany({}); // Also clear validation jobs to reset state
            totalDeleted += res.deletedCount;
            console.log(`- Deleted ${res.deletedCount} sanitized documents for ${tenant.databaseName}`);
        }
        
        console.log(`\nSuccessfully deleted a total of ${totalDeleted} sanitized documents.`);
        process.exit(0);
    } catch (err) {
        console.error("Error clearing documents:", err);
        process.exit(1);
    }
}

clearDocuments();
