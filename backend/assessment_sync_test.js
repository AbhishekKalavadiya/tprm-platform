
const mongoose = require('mongoose');
require('dotenv').config();

// MOCK DATA - Global Scope to avoid ReferenceErrors
const MOCK_USER_ID = new mongoose.Types.ObjectId();
const MOCK_QUESTIONNAIRE_ID = new mongoose.Types.ObjectId();
const MOCK_VENDOR_ID = new mongoose.Types.ObjectId();

async function runTest() {
    console.log('--- STARTING ASSESSMENT SYNC TEST ---');

    // 1. Connect to DB
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_dev', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
    }

    // 2. Load Actual Models
    // We cannot construct schemas inline differently than the app
    const VendorModelFactory = require('./src/modules/vendors/models/Vendor');
    const Vendor = VendorModelFactory(mongoose.connection);

    const QuestionnaireModelFactory = require('./src/modules/assessments/models/Questionnaire');
    const Questionnaire = QuestionnaireModelFactory(mongoose.connection);

    // Assessment Service
    const AssessmentService = require('./src/modules/assessments/services/assessment.service');
    const service = new AssessmentService(mongoose.connection);

    // 3. Setup Test Data

    // Clean up previous test vendor
    // Use try-catch for cleanup to not fail if collection empty
    try {
        await Vendor.deleteMany({ name: 'Test Vendor Sync' });
        await Vendor.deleteMany({ _id: MOCK_VENDOR_ID });
    } catch (e) { console.log('Cleanup warning:', e.message); }

    const vendor = await Vendor.create({
        _id: MOCK_VENDOR_ID,
        name: 'Test Vendor Sync',
        vendor_status: 'Pending Onboarding',
        contactName: 'Test Contact',
        contactEmail: 'test@example.com'
    });
    console.log(`[SETUP] Created Vendor: ${vendor.name} [Status: ${vendor.vendor_status}]`);

    // STEP 1: CREATE ASSESSMENT (Inherent)
    // Expected: Vendor Status -> 'In Assessment'
    console.log('\n--- STEP 1: Create Assessment (Inherent) ---');
    try {
        const assessment = await service.create({
            name: 'Sync Test Assessment',
            vendorId: MOCK_VENDOR_ID,
            questionnaireId: MOCK_QUESTIONNAIRE_ID, // Use dummy for inherent start
            dueDate: new Date(),
            assessmentType: 'Inherent'
        }, MOCK_USER_ID);

        console.log(`[ACTION] Assessment Created: ${assessment._id}`);
        await verifyVendorStatus(Vendor, MOCK_VENDOR_ID, 'In Assessment');

        // STEP 2: COMPLETE INHERENT RISK
        // Expected: Vendor Status -> 'In Assessment' (No Change, just stage update)
        console.log('\n--- STEP 2: Complete Inherent Risk ---');

        // Create actual VQ for reference
        const vq = await Questionnaire.create({
            title: 'Vendor Q Test',
            usageType: 'Vendor',
            isDefault: true,
            isActive: true,
            sections: [],
            createdBy: MOCK_USER_ID
        });

        await service.completeInherentRisk(assessment._id, {
            tier: 'High',
            justification: 'Critical Vendor',
            vendorQuestionnaireId: vq._id
        }, MOCK_USER_ID);
        console.log(`[ACTION] Inherent Risk Completed`);

        await verifyVendorStatus(Vendor, MOCK_VENDOR_ID, 'In Assessment');

        // Find the triggered child assessment (Vendor Questionnaire)
        const childAssessment = await service.Assessment.findOne({
            parentAssessmentId: assessment._id
        });
        if (!childAssessment) {
            throw new Error('Child assessment was not triggered/created!');
        }
        console.log(`[SETUP] Found Triggered Child Assessment: ${childAssessment._id}`);

        // STEP 3: VENDOR SUBMIT
        // Expected: Vendor Status -> 'In Assessment' (Internal status 'Review' starts)
        console.log('\n--- STEP 3: Vendor Submit ---');
        await service.submitAssessment(childAssessment._id, MOCK_USER_ID);
        console.log(`[ACTION] Assessment Submitted`);

        // STEP 4: ASSESSOR REVIEW SUBMIT
        // Expected: Vendor Status -> 'Pending Approval'
        console.log('\n--- STEP 4: Assessor Submit (Review) ---');
        await service.assessorSubmit(childAssessment._id, {
            rating: 'Medium',
            notes: 'Looks okay',
            responseFlags: {},
            responseComments: {}
        }, MOCK_USER_ID);
        console.log(`[ACTION] Assessor Submitted`);

        await verifyVendorStatus(Vendor, MOCK_VENDOR_ID, 'Pending Approval');

        // STEP 5: FINAL APPROVAL
        // Expected: Vendor Status -> 'Approved - Active'
        console.log('\n--- STEP 5: Admin Approve ---');
        await service.approveAssessment(childAssessment._id, 'Approved', 'Good to go', MOCK_USER_ID);
        console.log(`[ACTION] Admin Approved`);

        await verifyVendorStatus(Vendor, MOCK_VENDOR_ID, 'Approved - Active');

        console.log('\n___ TEST SUCCESS ___');
        process.exit(0);

    } catch (err) {
        console.error('\n[TEST FAILED]', err);
        process.exit(1);
    }
}

async function verifyVendorStatus(VendorModel, vendorId, expectedStatus) {
    const v = await VendorModel.findById(vendorId); // MOCK_VENDOR_ID is already ObjectId
    if (!v) {
        console.error(`[FAIL] Vendor not found: ${vendorId}`);
        throw new Error('Vendor not found');
    }
    if (v.vendor_status === expectedStatus) {
        console.log(`[PASS] Vendor Status is '${v.vendor_status}'`);
    } else {
        console.error(`[FAIL] Vendor Status is '${v.vendor_status}', expected '${expectedStatus}'`);
        // throw new Error(`Status Mismatch: Expected ${expectedStatus}, got ${v.vendor_status}`);
        // Let's not throw, just log for now to see full flow if possible? 
        // No, flow depends on state. Throwing is correct.
        throw new Error(`Status Mismatch: Expected ${expectedStatus}, got ${v.vendor_status}`);
    }
}

runTest();
