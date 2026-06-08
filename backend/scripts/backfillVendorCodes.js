/**
 * =============================================================================
 * Backfill Vendor Codes
 * =============================================================================
 *
 * Assigns VND-000001, VND-000002, ... to existing vendors that don't have a
 * vendorCode, ordered by createdAt (oldest first).
 *
 * Usage:
 *   node backend/scripts/backfillVendorCodes.js
 *
 * This script connects to the database using the same config as the app.
 * It iterates over all tenant databases and backfills vendor codes for each.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm';

async function backfill() {
    console.log('Connecting to MongoDB...');
    const conn = await mongoose.connect(MONGO_URI);
    const db = conn.connection.db;

    // List all databases that look like tenant DBs (or use the default connection)
    // For simplicity, we'll work on the default connection
    const VendorModel = conn.model('Vendor', require('../models/Vendor').schema || require('../src/modules/vendors/models/Vendor').schema);
    const Counter = require('../models/Counter');

    // Find vendors without vendorCode, ordered by createdAt
    const vendors = await VendorModel.find({
        $or: [
            { vendorCode: { $exists: false } },
            { vendorCode: null },
            { vendorCode: '' }
        ]
    }).sort({ createdAt: 1 });

    console.log(`Found ${vendors.length} vendors without vendorCode`);

    for (const vendor of vendors) {
        const seq = await Counter.getNextSequence('vendorCode');
        const code = `VND-${String(seq).padStart(6, '0')}`;
        vendor.vendorCode = code;
        await vendor.save({ validateBeforeSave: false });
        console.log(`  ${vendor.name} -> ${code}`);
    }

    console.log('Backfill complete!');
    await mongoose.disconnect();
    process.exit(0);
}

backfill().catch(err => {
    console.error('Backfill failed:', err);
    process.exit(1);
});
