/**
 * Lifecycle Automation Scheduler
 * Handles automated lifecycle tasks:
 * - Auto-reassessment every 12 months
 * - Auto-archive inactive vendors
 */

const cron = require('node-cron');

const { getMasterConnection } = require('../../../../config/masterDb');
const { getTenantConnection } = require('../../../../config/dbManager');
const MasterTenantSchema = require('../../admin/models/MasterTenant');
const VendorFactory = require('../../vendors/models/Vendor');
const AssessmentFactory = require('../../assessments/models/Assessment');
const AuditLogFactory = require('../../shared/models/AuditLog');
const automationService = require('./automationService');

class LifecycleAutomationScheduler {
    constructor() {
        this.jobs = new Map();
    }

    /**
     * Initialize all lifecycle automation jobs
     */
    initialize() {
        console.log('[Lifecycle Automation] Initializing scheduler...');

        // Daily job at 3:00 AM - Check for vendors needing reassessment
        this.scheduleAutoReassessment();

        // Daily job at 4:00 AM - Check for inactive vendors to archive
        this.scheduleAutoArchive();

        // Daily job at 5:00 AM - Fire user-defined scheduled automation triggers
        // (assessment_overdue, vendor_inactive, contract_expiring)
        this.scheduleUserDefinedTriggers();

        console.log('[Lifecycle Automation] ✅ Scheduler initialized');
    }

    /**
     * Schedule daily evaluation of user-defined time-based automation triggers.
     * Fires via automationService.triggerRules so any rules configured in the
     * Workflow Automation UI with triggers 'assessment_overdue',
     * 'vendor_inactive', or 'contract_expiring' run their actions (send_email,
     * create_assessment, send_notification, etc.).
     */
    scheduleUserDefinedTriggers() {
        const job = cron.schedule('0 5 * * *', async () => {
            console.log('[Lifecycle Automation] Running user-defined trigger evaluation...');
            await this.runUserDefinedTriggers();
        });
        this.jobs.set('user-defined-triggers', job);
        console.log('[Lifecycle Automation] User-defined trigger job scheduled: Daily at 5:00 AM');
    }

    /**
     * Iterate tenants and fire scheduled triggers for matching entities.
     */
    async runUserDefinedTriggers() {
        try {
            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenants = await MasterTenant.find({ isActive: true });

            for (const tenant of tenants) {
                try {
                    await this.evaluateTriggersForTenant(tenant.databaseName);
                } catch (error) {
                    console.error(`[UserTriggers] Error for tenant ${tenant.name}:`, error.message);
                }
            }
        } catch (error) {
            console.error('[UserTriggers] Job failed:', error);
        }
    }

    /**
     * Evaluate time-based triggers for a single tenant DB.
     */
    async evaluateTriggersForTenant(tenantDbName) {
        const tenantDb = await getTenantConnection(tenantDbName);
        const Vendor = VendorFactory(tenantDb);
        const Assessment = AssessmentFactory(tenantDb);
        const dbName = tenantDb.name;

        const now = new Date();

        // ---- assessment_overdue ----
        // Assessments with a dueDate in the past that are not yet finished.
        try {
            const overdueAssessments = await Assessment.find({
                dueDate: { $lt: now },
                status: { $nin: ['Completed', 'Approved', 'Rejected', 'Closed', 'Cancelled'] }
            }).populate('vendorId').lean();

            for (const a of overdueAssessments) {
                const payload = { ...a };
                if (a.vendorId && typeof a.vendorId === 'object') payload.vendor = a.vendorId;
                try {
                    await automationService.triggerRules('assessment_overdue', payload, dbName);
                } catch (e) {
                    console.warn(`[UserTriggers] assessment_overdue failed for ${a._id}:`, e.message);
                }
            }
        } catch (e) {
            console.warn(`[UserTriggers] assessment_overdue query failed for ${tenantDbName}:`, e.message);
        }

        // ---- vendor_inactive ----
        // Active vendors with no activity in 90+ days (the rule's cooldown +
        // condition filters can narrow this further).
        try {
            const inactiveCutoff = new Date();
            inactiveCutoff.setDate(inactiveCutoff.getDate() - 90);
            const inactiveVendors = await Vendor.find({
                isActive: true,
                $or: [
                    { lastActivityDate: { $lt: inactiveCutoff } },
                    { lastActivityDate: { $exists: false }, createdAt: { $lt: inactiveCutoff } }
                ]
            }).lean();

            for (const v of inactiveVendors) {
                const payload = { ...v, vendor: v };
                try {
                    await automationService.triggerRules('vendor_inactive', payload, dbName);
                } catch (e) {
                    console.warn(`[UserTriggers] vendor_inactive failed for ${v._id}:`, e.message);
                }
            }
        } catch (e) {
            console.warn(`[UserTriggers] vendor_inactive query failed for ${tenantDbName}:`, e.message);
        }

        // ---- contract_expiring ----
        // Vendors whose contract.endDate falls within the next 30 days.
        try {
            const soon = new Date();
            soon.setDate(soon.getDate() + 30);
            const expiringVendors = await Vendor.find({
                isActive: true,
                'contract.endDate': { $gte: now, $lte: soon }
            }).lean();

            for (const v of expiringVendors) {
                const payload = { ...v, vendor: v };
                try {
                    await automationService.triggerRules('contract_expiring', payload, dbName);
                } catch (e) {
                    console.warn(`[UserTriggers] contract_expiring failed for ${v._id}:`, e.message);
                }
            }
        } catch (e) {
            console.warn(`[UserTriggers] contract_expiring query failed for ${tenantDbName}:`, e.message);
        }
    }

    /**
     * Schedule auto-reassessment job (runs daily)
     */
    scheduleAutoReassessment() {
        // Run daily at 3:00 AM
        const job = cron.schedule('0 3 * * *', async () => {
            console.log('[Lifecycle Automation] Running auto-reassessment job...');
            await this.runAutoReassessment();
        });

        this.jobs.set('auto-reassessment', job);
        console.log('[Lifecycle Automation] Auto-reassessment job scheduled: Daily at 3:00 AM');
    }

    /**
     * Schedule auto-archive job (runs daily)
     */
    scheduleAutoArchive() {
        // Run daily at 4:00 AM
        const job = cron.schedule('0 4 * * *', async () => {
            console.log('[Lifecycle Automation] Running auto-archive job...');
            await this.runAutoArchive();
        });

        this.jobs.set('auto-archive', job);
        console.log('[Lifecycle Automation] Auto-archive job scheduled: Daily at 4:00 AM');
    }

    /**
     * Run auto-reassessment for all tenants
     */
    async runAutoReassessment() {
        try {
            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenants = await MasterTenant.find({ isActive: true });

            console.log(`[Auto-Reassessment] Processing ${tenants.length} tenants`);

            for (const tenant of tenants) {
                try {
                    await this.reassessVendorsForTenant(tenant.databaseName);
                } catch (error) {
                    console.error(`[Auto-Reassessment] Error for tenant ${tenant.name}:`, error);
                }
            }

            console.log('[Auto-Reassessment] Job completed');
        } catch (error) {
            console.error('[Auto-Reassessment] Job failed:', error);
        }
    }

    /**
     * Check and create assessments for vendors needing reaassessment
     */
    async reassessVendorsForTenant(tenantDbName) {
        const tenantDb = await getTenantConnection(tenantDbName);
        const Vendor = VendorFactory(tenantDb);
        const Assessment = AssessmentFactory(tenantDb);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // ---- Path 1: Vendors with an explicit next_reassessment_due date ----
        // This is the primary path — the admin/assessor picked a specific date
        // during assessment approval or via the vendor reassess UI.
        const dueDateVendors = await Vendor.find({
            isActive: true,
            vendor_status: 'Approved - Active',
            next_reassessment_due: { $lte: today }
        });

        // ---- Path 2: Fallback — vendors WITHOUT an explicit due date ----
        // Use their reassessment_frequency (default 12 months) against the
        // last completed assessment date.
        const noDateVendors = await Vendor.find({
            isActive: true,
            vendor_status: 'Approved - Active',
            $or: [
                { next_reassessment_due: null },
                { next_reassessment_due: { $exists: false } }
            ]
        });

        const frequencyDueVendors = [];
        for (const vendor of noDateVendors) {
            const frequencyMonths = vendor.reassessment_frequency || 12;
            const cutoffDate = new Date();
            cutoffDate.setMonth(cutoffDate.getMonth() - frequencyMonths);

            const latestAssessment = await Assessment.findOne({
                vendorId: vendor._id,
                status: { $in: ['Completed', 'Approved'] }
            }).sort({ completedDate: -1 });

            if (latestAssessment && latestAssessment.completedDate && latestAssessment.completedDate < cutoffDate) {
                frequencyDueVendors.push(vendor);
            }
        }

        // Combine both paths (dedupe by _id)
        const allDueMap = new Map();
        [...dueDateVendors, ...frequencyDueVendors].forEach(v => allDueMap.set(v._id.toString(), v));
        const allDueVendors = Array.from(allDueMap.values());

        if (allDueVendors.length === 0) {
            console.log(`[Auto-Reassessment] Tenant ${tenantDbName}: No vendors due for reassessment.`);
            return;
        }

        console.log(`[Auto-Reassessment] Tenant ${tenantDbName}: Found ${allDueVendors.length} vendor(s) due (${dueDateVendors.length} by date, ${frequencyDueVendors.length} by frequency).`);

        const ReassessmentService = require('../../assessments/services/reassessment.service');
        const reassessmentService = new ReassessmentService(tenantDb);
        let reassessmentsCreated = 0;

        for (const vendor of allDueVendors) {
            try {
                // Skip if an in-progress assessment already exists
                const existingAssessment = await Assessment.findOne({
                    vendorId: vendor._id,
                    status: { $nin: ['Completed', 'Approved', 'Rejected', 'Closed', 'Cancelled'] }
                });

                if (existingAssessment) {
                    console.log(`[Auto-Reassessment] Skipping ${vendor.name}: already has an active assessment (${existingAssessment.status}).`);
                    continue;
                }

                const triggeredBy = vendor.internalOwner || vendor.businessOwnerId;
                if (!triggeredBy) {
                    console.warn(`[Auto-Reassessment] Vendor ${vendor.name} has no owner assigned, skipping.`);
                    continue;
                }

                await reassessmentService.triggerReassessment(
                    vendor._id,
                    triggeredBy,
                    { immediate: true }
                );

                reassessmentsCreated++;
                console.log(`[Auto-Reassessment] Triggered reassessment for vendor: ${vendor.name}`);
            } catch (err) {
                console.error(`[Auto-Reassessment] Failed for ${vendor.name}:`, err.message);
            }
        }

        console.log(`[Auto-Reassessment] Tenant ${tenantDbName}: Created ${reassessmentsCreated} reassessments.`);
    }

    /**
     * Run auto-archive for all tenants
     */
    async runAutoArchive() {
        try {
            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenants = await MasterTenant.find({ isActive: true });

            console.log(`[Auto-Archive] Processing ${tenants.length} tenants`);

            for (const tenant of tenants) {
                try {
                    await this.archiveInactiveVendors(tenant.databaseName);
                } catch (error) {
                    console.error(`[Auto-Archive] Error for tenant ${tenant.name}:`, error);
                }
            }

            console.log('[Auto-Archive] Job completed');
        } catch (error) {
            console.error('[Auto-Archive] Job failed:', error);
        }
    }

    /**
     * Archive vendors that have been inactive for specified period
     */
    async archiveInactiveVendors(tenantDbName) {
        const tenantDb = await getTenantConnection(tenantDbName);
        const Vendor = VendorFactory(tenantDb);
        const AuditLog = AuditLogFactory(tenantDb);

        // Get config for inactivity period (default: 24 months)
        const inactivityMonths = 24;
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - inactivityMonths);

        // Find inactive vendors
        const inactiveVendors = await Vendor.find({
            isActive: true,
            status: { $ne: 'Offboarded' },
            $or: [
                { lastActivityDate: { $lt: cutoffDate } },
                {
                    createdAt: { $lt: cutoffDate },
                    lastActivityDate: { $exists: false }
                }
            ]
        });

        let archivedCount = 0;

        for (const vendor of inactiveVendors) {
            // Archive vendor
            vendor.status = 'Offboarded';
            vendor.isActive = false;
            vendor.offboardedAt = new Date();
            vendor.offboardingReason = `Automatically archived due to ${inactivityMonths} months of inactivity`;
            vendor.isAutomatedArchive = true;
            await vendor.save();

            // Create audit log
            await AuditLog.log({
                action: 'VENDOR_AUTO_ARCHIVED',
                userId: null,
                userEmail: 'system',
                resourceType: 'Vendor',
                resourceId: vendor._id,
                description: `Automatically archived vendor "${vendor.name}" due to ${inactivityMonths} months of inactivity`,
                previousState: { status: vendor.status, isActive: true },
                newState: { status: 'Offboarded', isActive: false },
                isSuccess: true
            });

            archivedCount++;
            console.log(`[Auto-Archive] Archived inactive vendor: ${vendor.name}`);
        }

        console.log(`[Auto-Archive] Tenant ${tenantDbName}: Archived ${archivedCount} inactive vendors`);
    }

    /**
     * Manually trigger auto-reassessment (for testing/admin use)
     */
    async triggerAutoReassessment(tenantDbName) {
        console.log(`[Auto-Reassessment] Manual trigger for tenant: ${tenantDbName}`);
        await this.reassessVendorsForTenant(tenantDbName);
    }

    /**
     * Manually trigger auto-archive (for testing/admin use)
     */
    async triggerAutoArchive(tenantDbName) {
        console.log(`[Auto-Archive] Manual trigger for tenant: ${tenantDbName}`);
        await this.archiveInactiveVendors(tenantDbName);
    }

    /**
     * Stop all scheduled jobs
     */
    stop() {
        this.jobs.forEach((job, name) => {
            job.stop();
            console.log(`[Lifecycle Automation] Stopped job: ${name}`);
        });
        this.jobs.clear();
    }
}

// Create singleton instance
const lifecycleAutomationScheduler = new LifecycleAutomationScheduler();

module.exports = lifecycleAutomationScheduler;
