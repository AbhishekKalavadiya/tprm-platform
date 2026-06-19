/**
 * Assessment Reminder Service
 * Checks for assessments with upcoming or overdue due dates and sends notifications
 */

const cron = require('node-cron');
const mongoose = require('mongoose');
const { sendEmail } = require('../../shared/utils/email');

class AssessmentReminderService {
    constructor() {
        this.cronJob = null;
    }

    /**
     * Start the reminder scheduler
     */
    start() {
        // Run daily at 9:00 AM
        this.cronJob = cron.schedule('0 9 * * *', async () => {
            console.log('[Assessment Reminders] Running daily check...');
            await this.checkAndSendReminders();
        });

        console.log('[Assessment Reminders] Scheduler started - runs daily at 9:00 AM');
    }

    /**
     * Stop the scheduler
     */
    stop() {
        if (this.cronJob) {
            this.cronJob.stop();
            console.log('[Assessment Reminders] Scheduler stopped');
        }
    }

    /**
     * Check assessments and send reminders
     */
    async checkAndSendReminders() {
        try {
            const { getMasterConnection } = require('../../../../config/masterDb');
            const { getTenantConnection } = require('../../../../config/dbManager');
            const MasterTenantSchema = require('../../admin/models/MasterTenant');

            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenants = await MasterTenant.find({ isActive: true });

            for (const tenant of tenants) {
                try {
                    const tenantDb = await getTenantConnection(tenant.databaseName);
                    await this.processTenant(tenantDb, tenant);
                } catch (err) {
                    console.error(`[Assessment Reminders] Error processing tenant ${tenant.name}:`, err.message);
                }
            }

            console.log('[Assessment Reminders] Check completed');
        } catch (error) {
            console.error('[Assessment Reminders] Error checking reminders:', error);
        }
    }

    /**
     * Process reminders for a specific tenant
     */
    async processTenant(tenantDb, tenant) {
        try {
            const AssessmentModelFactory = require('../models/Assessment');
            const UserModelFactory = require('../../access_control/models/User');
            const VendorModelFactory = require('../../vendors/models/Vendor');
            const QuestionnaireModelFactory = require('../models/Questionnaire');

            const Assessment = tenantDb.models.Assessment || AssessmentModelFactory(tenantDb);
            const User = tenantDb.models.User || UserModelFactory(tenantDb);
            const Vendor = tenantDb.models.Vendor || VendorModelFactory(tenantDb);
            const Questionnaire = tenantDb.models.Questionnaire || QuestionnaireModelFactory(tenantDb);

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const threeDaysFromNow = new Date(today);
            threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

            const sevenDaysFromNow = new Date(today);
            sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

            // Find assessments that need reminders
            const assessments = await Assessment.find({
                status: { $in: ['Draft', 'Sent', 'In Progress'] },
                dueDate: { $exists: true, $ne: null },
                $or: [
                    // Overdue
                    { dueDate: { $lt: today } },
                    // Due today
                    { dueDate: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } },
                    // Due in 3 days
                    { dueDate: { $gte: threeDaysFromNow, $lt: new Date(threeDaysFromNow.getTime() + 24 * 60 * 60 * 1000) } },
                    // Due in 7 days
                    { dueDate: { $gte: sevenDaysFromNow, $lt: new Date(sevenDaysFromNow.getTime() + 24 * 60 * 60 * 1000) } }
                ]
            }).populate('assignedTo vendorId questionnaireId');

            for (const assessment of assessments) {
                await this.sendReminder(assessment, tenant);
            }

            console.log(`[Assessment Reminders] Processed ${assessments.length} reminders for tenant: ${tenant.name}`);
        } catch (error) {
            console.error(`[Assessment Reminders] Error processing tenant ${tenant.name}:`, error);
        }
    }

    /**
     * Send reminder notification
     */
    async sendReminder(assessment, tenant) {
        try {
            if (!assessment.assignedTo || !assessment.assignedTo.email) {
                console.log(`[Assessment Reminders] No assigned user for assessment ${assessment._id}`);
                return;
            }

            const dueDate = new Date(assessment.dueDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            let reminderType = '';
            let subject = '';
            let urgencyLevel = '';

            if (dueDate < today) {
                reminderType = 'OVERDUE';
                urgencyLevel = 'urgent';
                const daysOverdue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
                subject = `⚠️ OVERDUE: Assessment Due (${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue)`;
            } else if (dueDate.getTime() === today.getTime()) {
                reminderType = 'DUE_TODAY';
                urgencyLevel = 'high';
                subject = `⏰ Assessment Due TODAY`;
            } else {
                const daysUntilDue = Math.floor((dueDate - today) / (1000 * 60 * 60 * 24));
                reminderType = `DUE_IN_${daysUntilDue}_DAYS`;
                urgencyLevel = 'normal';
                subject = ` Assessment Due in ${daysUntilDue} days`;
            }

            const vendorName = typeof assessment.vendorId === 'object' ? assessment.vendorId.name : 'Unknown Vendor';
            const questionnaireName = typeof assessment.questionnaireId === 'object'
                ? (assessment.questionnaireId.title || assessment.questionnaireId.name)
                : 'Unknown Questionnaire';

            // Prepare email content
            const emailBody = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #333;">Assessment Reminder</h2>
                    
                    <div style="background-color: ${urgencyLevel === 'urgent' ? '#fee' : urgencyLevel === 'high' ? '#fef3cd' : '#e3f2fd'}; padding: 15px; border-radius: 5px; margin: 20px 0;">
                        <p style="margin: 0; font-weight: bold;">${subject}</p>
                    </div>

                    <h3 style="color: #666;">Assessment Details:</h3>
                    <ul style="line-height: 1.8;">
                        <li><strong>Vendor:</strong> ${vendorName}</li>
                        <li><strong>Questionnaire:</strong> ${questionnaireName}</li>
                        <li><strong>Due Date:</strong> ${dueDate.toLocaleDateString()}</li>
                        <li><strong>Status:</strong> ${assessment.status}</li>
                    </ul>

                    <p style="margin-top: 20px;">
                        Please log in to the TPRM platform to complete this assessment.
                    </p>

                    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #888; font-size: 12px;">
                        <p>This is an automated reminder from ${tenant.name} TPRM System.</p>
                    </div>
                </div>
            `;

            // Send email (if email service is configured)
            if (process.env.EMAIL_ENABLED === 'true') {
                await sendEmail({
                    to: assessment.assignedTo.email,
                    subject: `[TPRM] ${subject}`,
                    html: emailBody
                });

                console.log(`[Assessment Reminders] Sent ${reminderType} reminder to ${assessment.assignedTo.email} for assessment ${assessment._id}`);
            } else {
                console.log(`[Assessment Reminders] Email disabled - would send ${reminderType} to ${assessment.assignedTo.email}`);
            }

        } catch (error) {
            console.error(`[Assessment Reminders] Error sending reminder for assessment ${assessment._id}:`, error);
        }
    }

    /**
     * Manual trigger for testing
     */
    async triggerManualCheck() {
        console.log('[Assessment Reminders] Manual check triggered');
        await this.checkAndSendReminders();
    }
}

// Create singleton instance
const assessmentReminderService = new AssessmentReminderService();

module.exports = assessmentReminderService;
