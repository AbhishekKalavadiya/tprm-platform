/**
 * =============================================================================
 * Vendor State Machine Service
 * =============================================================================
 * 
 * Manages transitions between vendor lifecycle states.
 * Enforces rules and triggers side effects.
 */

const mongoose = require('mongoose');
// NotificationService path verification needed. 
// If specific file not found, we will omit or use a placeholder for now to unblock verification.
// const NotificationService = require('../../shared/services/notification.service'); 

class VendorStateMachine {
    constructor(db) {
        this.db = db;
    }

    /**
     * Get valid transitions for current state
     */
    getValidTransitions(currentStatus) {
        const transitions = {
            'Pending Onboarding': ['In Assessment', 'Offboarded'],
            'In Assessment': ['In Assessment', 'Pending Approval', 'Offboarded'],
            'Pending Approval': ['Approved - Active', 'Rejected', 'Offboarded'],
            'Approved - Active': ['In Assessment', 'Offboarded'],
            'Rejected': ['Offboarded'],
            'Offboarded': [] // Terminal
        };
        return transitions[currentStatus] || [];
    }

    /**
     * Attempt to transition vendor to new status
     */
    async transition(vendorId, newStatus, triggerData = {}, userId) {
        const Vendor = this.db.models.Vendor || require('../models/Vendor')(this.db);
        const vendor = await Vendor.findById(vendorId);

        if (!vendor) throw new Error('Vendor not found');

        const currentStatus = vendor.vendor_status || 'Pending Onboarding';

        // 1. Validate Transition
        const validNextStates = this.getValidTransitions(currentStatus);
        if (!validNextStates.includes(newStatus)) {
            // Allow force Override if needed, but for now strict
            throw new Error(`Invalid transition from ${currentStatus} to ${newStatus}`);
        }

        // 2. Perform Side Effects BEFORE saving (or after, depending on consistency needs)
        // We will perform logic that might block the transition first

        switch (newStatus) {
            case 'In Assessment':
                // Trigger: Assessment Created
                // If coming from Approved, it's a re-assessment
                break;

            case 'Pending Approval':
                // Trigger: Assessment Completed
                await this.handlePendingApproval(vendor, triggerData);
                break;

            case 'Approved - Active':
                // Trigger: Admin Approved
                await this.handleApprovedActive(vendor, triggerData);
                break;

            case 'Rejected':
                // Trigger: Admin Rejected
                await this.handleRejected(vendor, triggerData);
                break;

            case 'Offboarded':
                // Trigger: Offboarding
                break;
        }

        // 3. Update Status
        vendor.vendor_status = newStatus;

        // Track History (assuming statusHistory supports this or we add a new log)
        if (!vendor.statusHistory) vendor.statusHistory = [];
        vendor.statusHistory.push({
            status: newStatus,
            changedBy: userId,
            changedAt: new Date(),
            reason: triggerData.reason || `Transitioned to ${newStatus}`
        });

        await vendor.save();

        // 4. Post-Transition Side Effects (Notifications)
        try {
            await this.sendNotifications(vendor, newStatus, triggerData);
        } catch (e) {
            console.error('Notification error', e);
        }

        return vendor;
    }

    // Mocking Notification handlers until Service is located
    async handlePendingApproval(vendor, data) {
        console.log(`[VendorStateMachine] Notify Admin: Vendor ${vendor.name} pending approval.`);
    }

    async handleApprovedActive(vendor, data) {
        vendor.isActive = true;
        if (data.riskTier) vendor.riskTier = data.riskTier;
        console.log(`[VendorStateMachine] Notify Owner: Vendor ${vendor.name} approved.`);
    }

    async handleRejected(vendor, data) {
        console.log(`[VendorStateMachine] Notify Owner: Vendor ${vendor.name} rejected.`);
    }

    async sendNotifications(vendor, status, data) {
        // Placeholder
    }
}

module.exports = VendorStateMachine;
