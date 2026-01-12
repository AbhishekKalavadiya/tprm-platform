
import mongoose from 'mongoose';
import Vendor from '../models/Vendor';
import dotenv from 'dotenv';
import path from 'path';

// Load env
dotenv.config({ path: path.join(__dirname, '../../.env') });

const verifyDepartment = async () => {
    try {
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_platform';
        await mongoose.connect(mongoUri);
        console.log('Connected to MongoDB');

        // Clean up previous test data
        const tenantId = new mongoose.Types.ObjectId();
        const name = "TestVendor_" + Date.now(); // Unique name for this run

        console.log(`Testing with Vendor Name: ${name}`);

        // 1. Create Vendor A (IT)
        console.log('1. Creating Vendor A (IT)...');
        const vendorA = await Vendor.create({
            tenantId,
            name,
            department: 'IT',
            contactName: 'Test Contact',
            contactEmail: 'test@example.com'
        });
        console.log('   Success: Created Vendor A');

        // 2. Create Vendor B (HR) - Should Succeed (Same Name, Diff Dept)
        console.log('2. Creating Vendor B (HR) - Sibling with different department...');
        try {
            const vendorB = await Vendor.create({
                tenantId,
                name,
                department: 'HR',
                contactName: 'Test Contact',
                contactEmail: 'test@example.com'
            });
            console.log('   Success: Created Vendor B (As Expected)');
        } catch (error: any) {
            console.error('   FAILED: Could not create Vendor B:', error.message);
            process.exit(1);
        }

        // 3. Create Vendor C (IT) - Should Fail (Same Name, Same Dept)
        console.log('3. Creating Vendor C (IT) - Duplicate...');
        try {
            await Vendor.create({
                tenantId,
                name,
                department: 'IT',
                contactName: 'Test Contact',
                contactEmail: 'test@example.com'
            });
            console.error('   FAILED: Created Vendor C (Should have failed due to unique constraint)');
            process.exit(1);
        } catch (error: any) {
            if (error.code === 11000) {
                console.log('   Success: Duplicate creation failed as expected (Duplicate Key Error)');
            } else {
                console.error('   Unexpected Error:', error);
                process.exit(1);
            }
        }

        console.log('\nVERIFICATION COMPLETE: All checks passed.');

        // Cleanup
        await Vendor.deleteMany({ name: new RegExp(name) });
        console.log('Cleanup complete.');

        process.exit(0);

    } catch (error) {
        console.error('Script Error:', error);
        process.exit(1);
    }
};

verifyDepartment();
