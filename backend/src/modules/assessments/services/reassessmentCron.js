/**
 * Reassessment Cron Job
 * Runs daily at 2:00 AM to check for vendors needing reassessment.
 */

const cron = require('node-cron');

const startReassessmentCron = () => {
    cron.schedule('0 2 * * *', async () => {
        console.log('[ReassessmentCron] Running daily reassessment check...');

        try {
            // Dynamic imports to avoid circular dependency issues at startup
            const { getMasterConnection } = require('../../shared/config/masterDb');
            const { getTenantConnection } = require('../../shared/config/dbManager');

            const masterConn = await getMasterConnection();
            const MasterTenantSchema = require('../../admin/models/MasterTenant');
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

            const tenants = await MasterTenant.find({ isActive: true });

            for (const tenant of tenants) {
                try {
                    const tenantDb = await getTenantConnection(tenant.databaseName);
                    await processTenantsReassessments(tenantDb);
                } catch (err) {
                    console.error(`[ReassessmentCron] Error processing tenant ${tenant.name}:`, err.message);
                }
            }

            console.log('[ReassessmentCron] Daily check completed.');
        } catch (err) {
            console.error('[ReassessmentCron] Fatal error:', err.message);
        }
    });

    console.log('[ReassessmentCron] Scheduled daily at 2:00 AM');
};

async function processTenantsReassessments(tenantDb) {
    const VendorModelFactory = require('../../vendors/models/Vendor');
    const Vendor = VendorModelFactory(tenantDb);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dueVendors = await Vendor.find({
        next_reassessment_due: { $lte: today },
        vendor_status: 'Approved - Active',
        isActive: true
    });

    if (dueVendors.length === 0) return;

    console.log(`[ReassessmentCron] Found ${dueVendors.length} vendors due for reassessment in tenant ${tenantDb.name}`);

    const ReassessmentService = require('./reassessment.service');
    const reassessmentService = new ReassessmentService(tenantDb);

    for (const vendor of dueVendors) {
        try {
            const triggeredBy = vendor.internalOwner || vendor.businessOwnerId;
            if (!triggeredBy) {
                console.warn(`[ReassessmentCron] Vendor ${vendor.name} has no owner assigned, skipping.`);
                continue;
            }

            await reassessmentService.triggerReassessment(
                vendor._id,
                triggeredBy,
                { immediate: true }
            );

            console.log(`[ReassessmentCron] Triggered reassessment for vendor: ${vendor.name}`);
        } catch (err) {
            console.error(`[ReassessmentCron] Failed to trigger reassessment for ${vendor.name}:`, err.message);
        }
    }
}

module.exports = startReassessmentCron;
