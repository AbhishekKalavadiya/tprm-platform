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

        // Get config for reassessment interval (default: 12 months)
        const reassessmentMonths = 12;
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - reassessmentMonths);

        // Find active vendors that need reassessment
        const vendors = await Vendor.find({
            isActive: true,
            status: { $in: ['Active', 'Under Review'] }
        });

        let reassessmentsCreated = 0;

        for (const vendor of vendors) {
            // Get latest completed assessment
            const latestAssessment = await Assessment.findOne({
                vendorId: vendor._id,
                status: { $in: ['Completed', 'Approved'] }
            }).sort({ completedDate: -1 });

            // Check if vendor needs reassessment
            const needsReassessment = !latestAssessment ||
                (latestAssessment.completedDate && latestAssessment.completedDate < cutoffDate);

            if (needsReassessment) {
                // Check if assessment already exists
                const existingAssessment = await Assessment.findOne({
                    vendorId: vendor._id,
                    status: { $in: ['Not Started', 'In Progress', 'Under Review'] }
                });

                if (!existingAssessment) {
                    // Create new assessment
                    const newAssessment = new Assessment({
                        vendorId: vendor._id,
                        type: 'Periodic Security Assessment',
                        status: 'Not Started',
                        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
                        assignedTo: vendor.assessorId,
                        isAutomated: true,
                        automationReason: 'Auto-reassessment (12-month cycle)'
                    });

                    await newAssessment.save();
                    reassessmentsCreated++;

                    console.log(`[Auto-Reassessment] Created assessment for vendor: ${vendor.name}`);
                }
            }
        }

        console.log(`[Auto-Reassessment] Tenant ${tenantDbName}: Created ${reassessmentsCreated} reassessments`);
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
