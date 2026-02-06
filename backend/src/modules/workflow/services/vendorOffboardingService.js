/**
 * Vendor Offboarding Service
 * Handles complete vendor offboarding workflow
 */

const mongoose = require('mongoose');

class VendorOffboardingService {
    /**
       * Complete vendor offboarding workflow
       * If questionnaireId is provided, initiates questionnaire-based offboarding
       * Otherwise, immediately offboards the vendor
       */
    async offboardVendor(vendorId, offboardingData, db, userId, userEmail) {
        try {
            // Use model factories to ensure schemas are registered
            const VendorFactory = require('../../vendors/models/Vendor');
            const AssessmentFactory = require('../../assessments/models/Assessment');
            const NotificationFactory = require('../../shared/models/Notification');
            const AuditLogFactory = require('../../shared/models/AuditLog');
            const QuestionnaireFactory = require('../../assessments/models/Questionnaire');

            const Vendor = VendorFactory(db);
            const Assessment = AssessmentFactory(db);
            const Notification = NotificationFactory(db);
            const AuditLog = AuditLogFactory(db);
            const Questionnaire = QuestionnaireFactory(db);

            // 1. Get vendor
            const vendor = await Vendor.findById(vendorId)
                .populate('businessOwnerId')
                .populate('assessorId')
                .populate('internalOwner');

            if (!vendor) {
                throw new Error('Vendor not found');
            }

            if (vendor.status === 'Offboarded') {
                throw new Error('Vendor is already offboarded');
            }

            const vendorName = vendor.name;

            // Check if questionnaire-based offboarding is requested
            if (offboardingData.questionnaireId) {
                // Questionnaire-based offboarding - initiate workflow
                const questionnaire = await Questionnaire.findById(offboardingData.questionnaireId);
                if (!questionnaire) {
                    throw new Error('Offboard questionnaire not found');
                }

                // Create offboard assessment
                const assessment = await Assessment.create({
                    vendorId: vendor._id,
                    questionnaireId: questionnaire._id,
                    name: `Offboarding Assessment - ${vendor.name}`, // Explicitly map to 'name' field
                    title: `Offboarding Assessment - ${vendor.name}`, // Keep title for robustness if needed elsewhere
                    status: 'Not Started',
                    assessmentType: 'Offboard',
                    createdBy: userId,
                    initiatedBy: userId, // Required field
                    assignedTo: userId, // Will be sent to vendor contact
                    dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
                    responses: questionnaire.questions.map(q => ({
                        questionId: q.questionId,
                        question: q.text,
                        type: q.type,
                        response: null,
                        score: null
                    }))
                });

                // Update vendor with pending offboarding status
                vendor.offboardingStatus = 'Pending Questionnaire';
                vendor.offboardingAssessmentId = assessment._id;
                vendor.offboardingReason = offboardingData.reason || '';
                vendor.offboardingNotes = offboardingData.notes || '';
                await vendor.save();

                // Create notification for vendor contact (only if businessOwner exists)
                if (vendor.businessOwnerId?._id) {
                    await Notification.create({
                        recipient: vendor.businessOwnerId._id,
                        title: `Offboarding Questionnaire Required: ${vendorName}`,
                        message: `An offboarding questionnaire has been initiated for ${vendorName}. Please complete the assessment.`,
                        type: 'SYSTEM',
                        resourceType: 'Assessment',
                        resourceId: assessment._id
                    });
                }

                // Audit log
                await AuditLog.log({
                    action: 'OFFBOARDING_INITIATED',
                    userId: userId,
                    userEmail: userEmail,
                    resourceType: 'Vendor',
                    resourceId: vendorId,
                    description: `Initiated offboarding workflow for ${vendorName} with questionnaire`,
                    isSuccess: true
                });

                console.log(`[Offboarding] Initiated questionnaire-based offboarding for ${vendorName}`);

                return {
                    success: true,
                    vendorId: vendor._id,
                    vendorName: vendorName,
                    offboardingStatus: 'Pending Questionnaire',
                    assessmentId: assessment._id
                };
            }

            // Immediate offboarding (no questionnaire)
            const previousStatus = vendor.status;

            // 2. Update vendor status
            vendor.status = 'Offboarded';
            vendor.isActive = false;
            vendor.offboardedAt = new Date();
            vendor.offboardedBy = userId;
            vendor.offboardingReason = offboardingData.reason || '';
            vendor.offboardingNotes = offboardingData.notes || '';
            vendor.offboardingStatus = 'Approved';
            await vendor.save();

            console.log(`[Offboarding] Vendor ${vendorName} status updated to Offboarded`);

            // 3. Close all open assessments
            const openAssessments = await Assessment.find({
                vendorId: vendorId,
                status: { $in: ['Not Started', 'In Progress', 'Under Review'] }
            });

            const closedAssessmentIds = [];
            for (const assessment of openAssessments) {
                assessment.status = 'Cancelled';
                assessment.closedAt = new Date();
                assessment.closedBy = userId;
                assessment.closureReason = `Vendor offboarded: ${offboardingData.reason || 'N/A'}`;
                await assessment.save();
                closedAssessmentIds.push(assessment._id);
            }

            console.log(`[Offboarding] Closed ${openAssessments.length} open assessments`);

            // 4. Collect stakeholder emails
            const stakeholders = [];
            if (vendor.businessOwnerId && vendor.businessOwnerId._id) {
                stakeholders.push({
                    _id: vendor.businessOwnerId._id,
                    name: vendor.businessOwnerId.name,
                    email: vendor.businessOwnerId.email,
                    role: 'Business Owner'
                });
            }
            if (vendor.assessorId && vendor.assessorId._id) {
                stakeholders.push({
                    _id: vendor.assessorId._id,
                    name: vendor.assessorId.name,
                    email: vendor.assessorId.email,
                    role: 'Assessor'
                });
            }
            if (vendor.internalOwner && vendor.internalOwner._id) {
                stakeholders.push({
                    _id: vendor.internalOwner._id,
                    name: vendor.internalOwner.name,
                    email: vendor.internalOwner.email,
                    role: 'Internal Owner'
                });
            }

            // 5. Send notifications to stakeholders (only if we have valid recipients)
            if (stakeholders.length > 0) {
                const notificationPromises = stakeholders.map(stakeholder => {
                    const notification = new Notification({
                        recipient: stakeholder._id,
                        title: `Vendor Offboarded: ${vendorName}`,
                        message: `${vendorName} has been offboarded. ${openAssessments.length} assessment(s) have been closed. Reason: ${offboardingData.reason || 'Not specified'}`,
                        type: 'SYSTEM',
                        resourceType: 'Vendor',
                        resourceId: vendorId
                    });
                    return notification.save();
                });

                await Promise.all(notificationPromises);
            }

            // 6. Send emails if configured
            // Pass db.name as tenantId (assuming db name corresponds to tenantId in Multitenancy setup)
            // If db.name is not the tenantId key, logic in emailService or here needs adjustment.
            // Using db.name for now as it's the standard pattern.
            if (offboardingData.notifyStakeholders) {
                await this.sendOffboardingEmails(vendorName, stakeholders, offboardingData, db.name);
            }

            // 7. Create audit log
            await AuditLog.log({
                action: 'VENDOR_OFFBOARDED',
                userId: userId,
                userEmail: userEmail,
                resourceType: 'Vendor',
                resourceId: vendorId,
                description: `Offboarded vendor: ${vendorName}. Closed ${openAssessments.length} assessment(s).`,
                previousState: {
                    status: previousStatus,
                    isActive: true
                },
                newState: {
                    status: 'Offboarded',
                    isActive: false,
                    offboardedAt: vendor.offboardedAt,
                    offboardingReason: offboardingData.reason
                },
                isSuccess: true
            });

            console.log(`[Offboarding] Completed offboarding workflow for ${vendorName}`);

            return {
                success: true,
                vendorId: vendor._id,
                vendorName: vendorName,
                closedAssessments: closedAssessmentIds.length,
                notifiedStakeholders: stakeholders.length
            };

        } catch (error) {
            console.error('[Offboarding] Error:', error);
            throw error;
        }
    }

    /**
     * Approve offboarding after questionnaire is completed
     */
    async approveOffboarding(vendorId, db, userId, userEmail) {
        try {
            // Use model factories to ensure schemas are registered
            const VendorFactory = require('../../vendors/models/Vendor');
            const AssessmentFactory = require('../../assessments/models/Assessment');
            const AuditLogFactory = require('../../shared/models/AuditLog');

            const Vendor = VendorFactory(db);
            const Assessment = AssessmentFactory(db);
            const AuditLog = AuditLogFactory(db);

            const vendor = await Vendor.findById(vendorId);
            if (!vendor) {
                throw new Error('Vendor not found');
            }

            if (!vendor.offboardingStatus || vendor.offboardingStatus === 'Approved') {
                throw new Error('No pending offboarding to approve');
            }

            // Check if offboard assessment is completed
            if (vendor.offboardingAssessmentId) {
                const assessment = await Assessment.findById(vendor.offboardingAssessmentId);
                if (assessment && !['Completed', 'Submitted', 'Approved'].includes(assessment.status)) {
                    throw new Error('Offboarding questionnaire has not been completed yet');
                }
            }

            const previousStatus = vendor.status;

            // Complete offboarding
            vendor.status = 'Offboarded';
            vendor.isActive = false;
            vendor.offboardedAt = new Date();
            vendor.offboardedBy = userId;
            vendor.offboardingStatus = 'Approved';
            await vendor.save();

            // Close any remaining open assessments
            await Assessment.updateMany(
                { vendorId: vendorId, status: { $in: ['Not Started', 'In Progress', 'Under Review'] } },
                { $set: { status: 'Cancelled', closedAt: new Date(), closedBy: userId, closureReason: 'Vendor offboarded' } }
            );

            // Audit log
            await AuditLog.log({
                action: 'OFFBOARDING_APPROVED',
                userId: userId,
                userEmail: userEmail,
                resourceType: 'Vendor',
                resourceId: vendorId,
                description: `Approved offboarding for ${vendor.name}`,
                previousState: { status: previousStatus, offboardingStatus: 'Pending Approval' },
                newState: { status: 'Offboarded', offboardingStatus: 'Approved' },
                isSuccess: true
            });

            console.log(`[Offboarding] Approved offboarding for ${vendor.name}`);

            return { success: true, vendorId: vendor._id, vendorName: vendor.name };
        } catch (error) {
            console.error('[Offboarding] Approval error:', error);
            throw error;
        }
    }

    /**
     * Send offboarding notification emails
     */
    async sendOffboardingEmails(vendorName, stakeholders, offboardingData, tenantId) {
        const emailService = require('../../shared/utils/emailService');

        const emailPromises = stakeholders.map(stakeholder => {
            const emailHtml = `
                <html>
                    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <h2 style="color: #dc2626;">Vendor Offboarding Notification</h2>
                        <p>Dear ${stakeholder.name},</p>
                        <p>This is to inform you that the following vendor has been offboarded:</p>
                        <table style="border-collapse: collapse; margin: 20px 0;">
                            <tr>
                                <td style="padding: 8px; font-weight: bold;">Vendor Name:</td>
                                <td style="padding: 8px;">${vendorName}</td>
                            </tr>
                            <tr>
                                <td style="padding: 8px; font-weight: bold;">Offboarding Date:</td>
                                <td style="padding: 8px;">${new Date().toLocaleDateString()}</td>
                            </tr>
                            <tr>
                                <td style="padding: 8px; font-weight: bold;">Reason:</td>
                                <td style="padding: 8px;">${offboardingData.reason || 'Not specified'}</td>
                            </tr>
                            ${offboardingData.notes ? `
                            <tr>
                                <td style="padding: 8px; font-weight: bold;">Notes:</td>
                                <td style="padding: 8px;">${offboardingData.notes}</td>
                            </tr>
                            ` : ''}
                        </table>
                        <p><strong>All open assessments for this vendor have been automatically closed.</strong></p>
                        <p>If you have any questions, please contact your TPRM administrator.</p>
                        <hr style="margin: 20px 0; border: none; border-top: 1px solid #ddd;">
                        <p style="font-size: 12px; color: #666;">This is an automated notification from your TPRM system.</p>
                    </body>
                </html>
            `;

            return emailService.sendEmail({
                to: stakeholder.email,
                subject: `Vendor Offboarded: ${vendorName}`,
                html: emailHtml,
                tenantId
            });
        });

        await Promise.all(emailPromises);
        console.log(`[Offboarding] Sent ${stakeholders.length} offboarding emails`);
    }

    /**
     * Get offboarding candidates (inactive vendors)
     */
    async getOffboardingCandidates(db, daysInactive = 365) {
        try {
            // Use model factory to ensure schema is registered
            const VendorFactory = require('../../vendors/models/Vendor');
            const Vendor = VendorFactory(db);

            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

            const candidates = await Vendor.find({
                isActive: true,
                status: { $ne: 'Offboarded' },
                $or: [
                    { lastActivityDate: { $lt: cutoffDate } },
                    { createdAt: { $lt: cutoffDate }, lastActivityDate: { $exists: false } }
                ]
            }).select('name status lastActivityDate createdAt riskTier');

            return candidates;

        } catch (error) {
            console.error('[Offboarding] Error getting candidates:', error);
            return [];
        }
    }
}

// Create singleton instance
const vendorOffboardingService = new VendorOffboardingService();

module.exports = vendorOffboardingService;
