const mongoose = require('mongoose');
require('dotenv').config();
const { getMasterConnection } = require('./config/masterDb');
const { getTenantConnection } = require('./config/dbManager');
const VendorSchema = require('./models/Vendor').schema;

const run = async () => {
    try {
        await getMasterConnection();
        // Assuming tenant 'default' or I need to know the tenant.
        const Master = await getMasterConnection();
        // Correct schema for MasterTenant
        const Tenant = Master.model('Tenant', new mongoose.Schema({ name: String, subdomain: String, databaseName: String }));

        const tenants = await Tenant.find({});
        console.log('Tenants:', tenants.map(t => t.name));

        if (tenants.length === 0) {
            console.log('No tenants found.');
            return;
        }

        const tenant = tenants[0]; // Use first tenant
        console.log(`Checking vendors for tenant: ${tenant.name} (DB: ${tenant.databaseName})`);

        if (!tenant.databaseName) {
            console.error('Tenant has no databaseName!');
            return;
        }

        const db = await getTenantConnection(tenant.databaseName);
        const Vendor = db.model('Vendor', VendorSchema);

        const vendors = await Vendor.find({}, 'name riskTier status');
        console.log('Vendors:', vendors);

        const critical = await Vendor.find({ riskTier: { $in: ['Critical', 'High'] } });
        console.log('Critical/High Vendors count:', critical.length);

        if (critical.length === 0) {
            console.log('Creating a dummy Critical vendor...');
            await Vendor.create({
                name: 'TEST CRITICAL VENDOR 2',
                riskTier: 'Critical',
                status: 'Onboarding', // Valid status
                contactName: 'Test User',
                contactEmail: 'test@critical.com'
            });
            console.log('Created.');
        } else {
            console.log('Critical vendors exist. Widget should appear.');
        }

    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
};

run();
