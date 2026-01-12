/**
 * =============================================================================
 * Risk Engine (TypeScript)
 * =============================================================================
 * This module handles risk assessment workflows including:
 * - Creating vendor assessments after inherent assessment completion
 * - Auto-creating vendor users
 * - Sending vendor credentials
 */

import mongoose from 'mongoose';
import Assessment from '../models/Assessment';
import Vendor from '../models/Vendor';
import Questionnaire from '../models/Questionnaire';
import Notification from '../models/Notification';
import AuditLog from '../models/AuditLog';
import { createOrGetVendorUser } from './vendorUserHelper';
const { sendVendorCredentials } = require('../../utils/emailService');

const runRiskEngine = async (
    assessmentId: mongoose.Types.ObjectId,
    tenantId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId
): Promise<void> => {
    try {
        console.log(`[RiskEngine] Processing assessment ${assessmentId}`);

        // Get the inherent assessment
        const inherentAssessment = await Assessment.findById(assessmentId).populate('vendorId');
        if (!inherentAssessment || inherentAssessment.assessmentType !== 'Inherent') {
            console.log('[RiskEngine] Not an inherent assessment, skipping');
            return;
        }

        const vendor = inherentAssessment.vendorId as any;
        if (!vendor) {
            console.error('[RiskEngine] Vendor not found');
            return;
        }

        console.log(`[RiskEngine] Creating vendor assessment for: ${vendor.name}`);

        // Find or create vendor questionnaire template
        let vendorQuestionnaire = await Questionnaire.findOne({
            tenantId,
            usageType: 'Vendor',
            isActive: true
        });

        if (!vendorQuestionnaire) {
            console.log('[RiskEngine] No vendor questionnaire template found, skipping vendor assessment creation');
            return;
        }

        // Check if vendor assessment already exists
        const existingVendorAssessment = await Assessment.findOne({
            vendorId: vendor._id,
            questionnaireId: vendorQuestionnaire._id,
            assessmentType: 'Vendor',
            status: { $nin: ['Completed', 'Rejected', 'Closed'] }
        });

        if (existingVendorAssessment) {
            console.log('[RiskEngine] Vendor assessment already exists, skipping');
            return;
        }

        // Create responses array from questionnaire
        const responses = vendorQuestionnaire.questions.map(q => ({
            questionId: q.questionId,
            answer: null,
            status: 'Pending' as const
        }));

        // Create vendor assessment
        const vendorAssessment = await Assessment.create({
            tenantId,
            vendorId: vendor._id,
            questionnaireId: vendorQuestionnaire._id,
            name: `Vendor Assessment - ${vendor.name}`,
            assessmentType: 'Vendor',
            dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
            initiatedBy: userId,
            assignedTo: vendor.internalOwner,
            status: 'Sent',
            sentDate: new Date(),
            inherentRisk: inherentAssessment.inherentRisk,
            responses
        });

        console.log(`[RiskEngine] Created vendor assessment: ${vendorAssessment._id}`);

        // Update vendor status
        vendor.status = 'Vendor In-Progress';
        await vendor.save();

        // Create or get vendor user and send credentials
        if (vendor.contactEmail) {
            const { user: vendorUser, isNew, tempPassword } = await createOrGetVendorUser(vendor, tenantId.toString());

            // Send email with credentials
            if (isNew && tempPassword) {
                const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/login`;

                // Log credentials to console for development
                console.log('\n' + '='.repeat(60));
                console.log('🔐 VENDOR USER CREDENTIALS');
                console.log('='.repeat(60));
                console.log(`Email:    ${vendor.contactEmail}`);
                console.log(`Password: ${tempPassword}`);
                console.log(`Login:    ${loginUrl}`);
                console.log('='.repeat(60) + '\n');

                await sendVendorCredentials(
                    vendor.contactEmail,
                    vendor.contactName || vendor.name,
                    vendorAssessment.name,
                    tempPassword,
                    loginUrl
                ).catch((err: Error) => console.error('[RiskEngine] Email send error:', err));
            }

            // Create notification for vendor user
            await Notification.create({
                tenantId,
                recipient: vendorUser._id,
                type: 'ASSESSMENT_ASSIGNED',
                title: 'Vendor Assessment Assigned',
                message: `Please complete the vendor assessment: ${vendorAssessment.name}`,
                resourceId: vendorAssessment._id
            });
        }

        // Log the action
        await AuditLog.log({
            tenantId,
            userId,
            action: 'ASSESSMENT_CREATE',
            resourceType: 'Assessment',
            resourceId: vendorAssessment._id,
            description: `Risk Engine created vendor assessment for ${vendor.name}`,
            isSuccess: true
        });

        console.log(`[RiskEngine] Vendor assessment workflow completed successfully`);

    } catch (error) {
        console.error('[RiskEngine] Error:', error);
        throw error;
    }
};

export default runRiskEngine;
