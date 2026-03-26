/**
 * Verification Script for Vendor State Machine
 * 
 * Usage: node backend/scripts/verify_vendor_state_machine.js
 */

const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

const VendorStateMachine = require('../src/modules/vendors/services/vendorStateMachine');
const VendorModelFactory = require('../src/modules/vendors/models/Vendor');

async function verifyStateMachine() {
    console.log('--- Starting Vendor State Machine Verification ---');

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // Use a test tenant DB
        const db = mongoose.connection.useDb('test_tenant_verification');
        const Vendor = VendorModelFactory(db);
        const vendorStateMachine = new VendorStateMachine(db);

        // 1. Create Test Vendor
        const vendor = await Vendor.create({
            name: 'State Machine Test Vendor ' + Date.now(),
            vendor_status: 'Pending Onboarding',
            internalOwner: new mongoose.Types.ObjectId(), // Mock ID
            businessOwnerId: new mongoose.Types.ObjectId(), // Mock ID
            contactName: 'Test Contact',
            contactEmail: 'test@example.com'
        });
        console.log(`1. Created Vendor: ${vendor.name} [Status: ${vendor.vendor_status}]`);

        // 2. Transition: Pending Onboarding -> In Assessment
        console.log('2. Testing Transition: Pending Onboarding -> In Assessment');
        await vendorStateMachine.transition(vendor._id, 'In Assessment', { reason: 'Test Assessment Created' }, new mongoose.Types.ObjectId());
        const v2 = await Vendor.findById(vendor._id);
        console.log(`   Result Status: ${v2.vendor_status}`);
        if (v2.vendor_status !== 'In Assessment') throw new Error('Transition Failed');

        // 3. Transition: In Assessment -> Pending Approval
        console.log('3. Testing Transition: In Assessment -> Pending Approval');
        await vendorStateMachine.transition(vendor._id, 'Pending Approval', { reason: 'Test Assessment Completed' }, new mongoose.Types.ObjectId());
        const v3 = await Vendor.findById(vendor._id);
        console.log(`   Result Status: ${v3.vendor_status}`);
        if (v3.vendor_status !== 'Pending Approval') throw new Error('Transition Failed');

        // 4. Transition: Pending Approval -> Approved - Active
        console.log('4. Testing Transition: Pending Approval -> Approved - Active');
        await vendorStateMachine.transition(vendor._id, 'Approved - Active', { reason: 'Admin Approved' }, new mongoose.Types.ObjectId());
        const v4 = await Vendor.findById(vendor._id);
        console.log(`   Result Status: ${v4.vendor_status}`);
        console.log(`   Is Active: ${v4.isActive}`);
        if (v4.vendor_status !== 'Approved - Active' || !v4.isActive) throw new Error('Transition Failed');

        // 5. Test Invalid Transition
        console.log('5. Testing Invalid Transition: Approved - Active -> Pending Approval (Should Fail)');
        try {
            await vendorStateMachine.transition(vendor._id, 'Pending Approval', {}, new mongoose.Types.ObjectId());
            console.error('   FAILED: Invalid transition was allowed!');
        } catch (e) {
            console.log(`   SUCCESS: Transition blocked with error: ${e.message}`);
        }

        // Cleanup
        await Vendor.findByIdAndDelete(vendor._id);
        console.log('--- Verification Complete: SUCCESS ---');

    } catch (error) {
        console.error('--- Verification Failed ---');
        console.error(error);
    } finally {
        await mongoose.disconnect();
    }
}

verifyStateMachine();
