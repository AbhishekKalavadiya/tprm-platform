/**
 * Reassessment Service
 * Creates a new Inherent Risk assessment for a vendor (periodic reassessment).
 */

class ReassessmentService {
    constructor(db) {
        this.db = db;
    }

    /**
     * Trigger a reassessment for a vendor.
     * @param {string} vendorId - The vendor to reassess
     * @param {string} userId - The user triggering this (or owner for cron)
     * @param {Object} options - { immediate: boolean }
     * @returns {Object} { vendor, assessment }
     */
    async triggerReassessment(vendorId, userId, options = {}) {
        const VendorModelFactory = require('../../vendors/models/Vendor');
        const Vendor = VendorModelFactory(this.db);
        const vendor = await Vendor.findById(vendorId)
            .populate('internalOwner businessOwnerId', 'name email');

        if (!vendor) throw new Error('Vendor not found');

        // Only allow reassessment from 'Approved - Active' status
        const currentStatus = vendor.vendor_status || vendor.status;
        if (currentStatus !== 'Approved - Active' && currentStatus !== 'Completed') {
            throw new Error(`Cannot reassess vendor in status: ${currentStatus}. Must be Approved - Active.`);
        }

        // 1. Find the Inherent Risk Questionnaire template
        const AssessmentService = require('./assessment.service');
        const assessmentService = new AssessmentService(this.db);
        const questionnaire = await assessmentService.ensureInherentRiskTemplate(userId);

        // 2. Count previous assessments for numbering
        const AssessmentModelFactory = require('../models/Assessment');
        const Assessment = AssessmentModelFactory(this.db);
        const previousCount = await Assessment.countDocuments({
            vendorId: vendor._id,
            assessmentType: 'Inherent'
        });

        // Find the latest completed inherent assessment for linking
        const latestCompleted = await Assessment.findOne({
            vendorId: vendor._id,
            assessmentType: 'Inherent',
            status: { $in: ['Approved', 'Completed', 'Closed'] }
        }).sort({ completedDate: -1 });

        // 3. Create the new Inherent Risk Assessment
        const assignedTo = vendor.businessOwnerId || vendor.internalOwner || userId;
        const assignedToId = typeof assignedTo === 'object' ? assignedTo._id : assignedTo;

        const assessment = await assessmentService.create({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Reassessment #${previousCount} - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Inherent',
            assessment_type: 'Periodic',
            assessment_number: previousCount + 1,
            previous_assessment_id: latestCompleted ? latestCompleted._id : null,
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            assignedTo: assignedToId,
            sentDate: new Date()
        }, userId);

        // 4. Transition vendor status back to Inherent Assessment
        vendor.status = 'Inherent Assessment';

        const VendorStateMachine = require('../../vendors/services/vendorStateMachine');
        const stateMachine = new VendorStateMachine(this.db);
        try {
            await stateMachine.transition(
                vendor._id,
                'In Assessment',
                { reason: 'Periodic Reassessment triggered' },
                userId
            );
        } catch (e) {
            console.warn('[ReassessmentService] State transition warning:', e.message);
            vendor.vendor_status = 'In Assessment';
        }

        // 5. Update reassessment tracking fields
        vendor.last_reassessment_date = new Date();
        vendor.next_reassessment_due = null;
        vendor.lastActivityDate = new Date();
        await vendor.save();

        // 6. Notify Business Owner + all Admins
        const NotificationFactory = require('../../shared/models/Notification');
        const Notification = NotificationFactory(this.db);

        const recipientIds = new Set();
        if (assignedToId) recipientIds.add(assignedToId.toString());
        const adminIds = await NotificationFactory.getAdminRecipientIds(this.db);
        adminIds.forEach(id => recipientIds.add(id));
        if (userId) recipientIds.delete(userId.toString()); // actor exclusion

        if (recipientIds.size > 0) {
            await Notification.insertMany(Array.from(recipientIds).map(rid => ({
                recipient: rid,
                title: 'Reassessment: Inherent Risk Assessment Assigned',
                message: `A periodic reassessment has been initiated for ${vendor.name}. Please complete the Inherent Risk Assessment.`,
                type: 'SYSTEM',
                resourceType: 'Assessment',
                resourceId: assessment._id
            })));
        }

        return { vendor, assessment };
    }
}

module.exports = ReassessmentService;
