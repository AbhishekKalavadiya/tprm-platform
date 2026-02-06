const mongoose = require('mongoose');
const path = require('path');
const { getMasterConnection } = require('../config/masterDb');
const { getTenantConnection } = require('../config/dbManager');

// Mock request context
const tenantId = '67936a5a04467bd293e62df9';

const run = async () => {
    try {
        await mongoose.connect('mongodb://localhost:27017/tprm_master');
        console.log('Connected to Master DB');

        const MasterTenant = mongoose.connection.useDb('tprm_master').model('MasterTenant', new mongoose.Schema({
            name: String,
            subdomain: String,
            databaseName: String,
            status: String
        }, { timestamps: true }));

        const tenants = await MasterTenant.find();
        console.log(`Found ${tenants.length} tenants.`);

        for (const tenant of tenants) {
            console.log(`\n--- Checking Tenant: ${tenant.name} (${tenant.databaseName}) ---`);
            const tenantDb = mongoose.connection.useDb(tenant.databaseName);

            const User = tenantDb.model('User', new mongoose.Schema({
                name: String, email: String, role: String, vendorId: mongoose.Schema.Types.ObjectId
            }));
            const Vendor = tenantDb.model('Vendor', new mongoose.Schema({
                name: String, isActive: Boolean, status: String
            }));

            // 1. Get valid vendors
            const validVendors = await Vendor.find().select('_id');
            const validVendorIds = validVendors.map(v => v._id.toString());
            console.log(`Valid Vendor IDs: ${validVendorIds.length}`);

            // 2. Get Vendor Users
            const vendorUsers = await User.find({ role: 'Vendor' });
            console.log(`Total Vendor Users: ${vendorUsers.length}`);

            // 3. Find Orphans (Using map to allow async inside)
            const results = await Promise.all(vendorUsers.map(async user => {
                const isTarget = user.email.includes('aran') || user.email.includes('fur');

                if (isTarget) {
                    console.log(`[DEBUG TARGET] Found ${user.email}. VendorID: ${user.vendorId}`);
                    if (user.vendorId) {
                        const v = await Vendor.findById(user.vendorId);
                        console.log(`[DEBUG TARGET] Vendor DB Status: ${v ? 'FOUND' : 'MISSING'}`);
                        if (v) console.log(`[DEBUG TARGET] Vendor Details: Name="${v.name}", isActive=${v.isActive}, Status="${v.status}"`);
                    } else {
                        console.log(`[DEBUG TARGET] VendorID is NULL`);
                    }
                }

                if (!user.vendorId) {
                    if (isTarget) console.log('[ORPHAN CONFIRMED] No Vendor ID');
                    return true;
                }

                const exists = validVendorIds.includes(user.vendorId.toString());
                if (!exists) {
                    if (isTarget) console.log('[ORPHAN CONFIRMED] Vendor ID not in valid list');
                    // console.log(`[ORPHAN] ${user.name} (${user.email}) - VendorId: ${user.vendorId} (Not found in Vendors)`);
                }
                return !exists;
            }));

            const count = results.filter(Boolean).length;
            console.log(`Found ${count} orphaned users.`);
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await mongoose.disconnect();
    }
};

run();
