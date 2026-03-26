/**
 * Verification Script for Assessment Workflow
 * 
 * Usage: node backend/scripts/verify_assessment_workflow.js
 */

const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

const AssessmentModelFactory = require('../src/modules/assessments/models/Assessment');
const QuestionnaireModelFactory = require('../src/modules/assessments/models/Questionnaire');
// Vendor.js exports the factory function directly: module.exports = VendorFactory;
const VendorModelFactory = require('../src/modules/vendors/models/Vendor');
const AssessmentService = require('../src/modules/assessments/services/assessment.service');
const VendorStateMachine = require('../src/modules/vendors/services/vendorStateMachine');

async function verifyWorkflow() {
    console.log('--- Starting Assessment Workflow Verification ---');

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        const db = mongoose.connection.useDb('test_tenant_verification');

        // Factories
        const Assessment = AssessmentModelFactory(db);
        const Questionnaire = QuestionnaireModelFactory(db);
        const Vendor = VendorModelFactory(db);

        // Explicitly Register User Model globally for population to work
        const UserModelFactory = require('../src/modules/access_control/models/User'); // Correct path verified
        UserModelFactory(db);

        const service = new AssessmentService(db);

        // 1. Setup Test Data
        const vendor = await Vendor.create({
            name: 'Workflow Test Vendor ' + Date.now(),
            status: 'Risk Management', // Valid schema status
            vendor_status: 'In Assessment', // State machine status
            contactName: 'Test Contact',
            contactEmail: 'test@example.com',
            internalOwner: new mongoose.Types.ObjectId(),
            businessOwnerId: new mongoose.Types.ObjectId()
        });

        const questionnaire = await Questionnaire.create({
            title: 'Test Generic Questionnaire',
            version: '1.0',
            type: 'Standard',
            usageType: 'Vendor',
            createdBy: new mongoose.Types.ObjectId()
        });

        const assessment = await Assessment.create({
            name: 'Test Workflow Assessment',
            assessmentType: 'Initial',
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            status: 'In Progress',
            initiatedBy: new mongoose.Types.ObjectId(),
            dueDate: new Date()
        });

        console.log(`1. Created Assessment: ${assessment.name} [Status: ${assessment.status}]`);
        console.log(`   Vendor Status: ${vendor.vendor_status}`);

        // 2. Test "Assessor Submit" (Transition to Pending Approval)
        console.log('2. Testing Assessor Submit (Review Complete)');
        await service.assessorSubmit(assessment._id, {
            rating: 'Low',
            notes: 'Looks good'
        }, new mongoose.Types.ObjectId());

        const a2 = await Assessment.findById(assessment._id);
        const v2 = await Vendor.findById(vendor._id);
        console.log(`   Assessment Status: ${a2.status}`); // Should be Pending Approval
        console.log(`   Vendor Status: ${v2.vendor_status}`); // Should be Pending Approval (via State Machine)

        if (a2.status !== 'Pending Approval') throw new Error('Assessment failed to transition to Pending Approval');
        if (v2.vendor_status !== 'Pending Approval') throw new Error('Vendor failed to transition to Pending Approval');


        // 3. Test Approval (Approve Outcome)
        console.log('3. Testing Admin Approval (Outcome: Approve)');
        // Create Mock Risk if needed (but currently 0 unapproved risks is fine)

        await service.approveAssessment(assessment._id, 'Approved', 'Final Approval Notes', new mongoose.Types.ObjectId());

        const a3 = await Assessment.findById(assessment._id);
        const v3 = await Vendor.findById(vendor._id);

        console.log(`   Assessment Status: ${a3.status}`); // Approved
        console.log(`   Decision: ${a3.approval_decision}`); // Approved
        console.log(`   Vendor Status: ${v3.vendor_status}`); // Approved - Active

        if (a3.status !== 'Approved') throw new Error('Assessment failed to Approve');
        if (v3.vendor_status !== 'Approved - Active') throw new Error('Vendor failed to activate');

        // Cleanup
        await Assessment.findByIdAndDelete(assessment._id);
        await Vendor.findByIdAndDelete(vendor._id);
        await Questionnaire.findByIdAndDelete(questionnaire._id);
        console.log('--- Verification Complete: SUCCESS ---');

    } catch (error) {
        console.error('--- Verification Failed ---');
        console.error(error);
    } finally {
        await mongoose.disconnect();
    }
}

verifyWorkflow();
