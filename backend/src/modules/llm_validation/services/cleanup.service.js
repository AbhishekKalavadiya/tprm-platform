/**
 * =============================================================================
 * Cleanup Service (LLM Validation Module)
 * =============================================================================
 *
 * Daily retention cleanup:
 *   1. Delete expired SanitizedDocument records + their .txt files
 *   2. Delete old completed ValidationJob records (> 30 days)
 *   3. Reap stale running jobs (failsafe — also done on startup)
 *
 * Runs via node-cron at 02:00 daily.
 */

const fs = require('fs');
const { getMasterConnection } = require('../../../../config/masterDb');
const { getTenantConnection } = require('../../../../config/dbManager');
const MasterTenantSchema = require('../../admin/models/MasterTenant');

class CleanupService {
    /**
     * Run cleanup across all tenant databases.
     * Called by the cron job and on-demand.
     */
    static async runForAllTenants() {
        try {
            const masterConn = await getMasterConnection();
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
            const tenants = await MasterTenant.find({ isActive: true }).lean();

            for (const tenant of tenants) {
                try {
                    const db = await getTenantConnection(tenant.databaseName);
                    await CleanupService.cleanTenant(db, tenant.databaseName);
                } catch (err) {
                    console.error(`[LLM-Cleanup] Error cleaning tenant ${tenant.databaseName}:`, err.message);
                }
            }
        } catch (err) {
            console.error('[LLM-Cleanup] Failed to iterate tenants:', err.message);
        }
    }

    /**
     * Clean a single tenant database.
     */
    static async cleanTenant(db, tenantId) {
        const now = new Date();
        let docsDeleted = 0;
        let jobsDeleted = 0;
        let staleReaped = 0;

        // 1. Expired SanitizedDocuments
        const SanitizedDocument = db.models.SanitizedDocument || require('../models/SanitizedDocument')(db);
        const expiredDocs = await SanitizedDocument.find({ expiresAt: { $lt: now } });

        for (const doc of expiredDocs) {
            // Delete the .txt file
            try {
                if (doc.sanitizedTextPath) {
                    fs.unlinkSync(doc.sanitizedTextPath);
                }
            } catch (err) {
                if (err.code !== 'ENOENT') {
                    console.warn(`[LLM-Cleanup] Failed to delete file ${doc.sanitizedTextPath}:`, err.message);
                }
            }
            await SanitizedDocument.deleteOne({ _id: doc._id });
            docsDeleted++;
        }

        // 2. Old completed ValidationJobs
        const ValidationJob = db.models.ValidationJob || require('../models/ValidationJob')(db);
        const jobRetentionDays = Number(process.env.LLM_VALIDATION_JOB_RETENTION_DAYS) || 30;
        const jobCutoff = new Date(now.getTime() - jobRetentionDays * 24 * 60 * 60 * 1000);

        const jobResult = await ValidationJob.deleteMany({
            completedAt: { $lt: jobCutoff },
            status: { $ne: 'running' }
        });
        jobsDeleted = jobResult.deletedCount || 0;

        // 3. Reap stale running jobs (> 30 min old)
        const staleResult = await ValidationJob.updateMany(
            { status: 'running', updatedAt: { $lt: new Date(now.getTime() - 30 * 60 * 1000) } },
            { $set: { status: 'failed', error: 'Reaped as stale by cleanup cron' } }
        );
        staleReaped = staleResult.modifiedCount || 0;

        if (docsDeleted > 0 || jobsDeleted > 0 || staleReaped > 0) {
            console.log(`[LLM-Cleanup] Tenant ${tenantId}: ${docsDeleted} docs, ${jobsDeleted} jobs deleted, ${staleReaped} stale reaped`);
        }
    }
}

module.exports = CleanupService;
