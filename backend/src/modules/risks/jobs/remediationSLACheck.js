/**
 * =============================================================================
 * Remediation SLA Check — Daily Cron
 * =============================================================================
 * Runs daily at 00:05 UTC. For each tenant:
 *   1. Load all risks in 'Remediation In Progress' or 'Escalated'
 *   2. Check reminder schedule → dispatch due reminders
 *   3. Check deadline → escalate if passed
 */
const cron = require('node-cron');
const { getMasterConnection } = require('../../../../config/masterDb');
const { getTenantConnection } = require('../../../../config/dbManager');
const MasterTenantSchema = require('../../admin/models/MasterTenant');
const SlaConfigService = require('../services/slaConfig.service');
const RemediationService = require('../services/remediation.service');

function getNotifSvc(db) {
    try {
        const NotifSvc = require('../services/remediationNotification.service');
        return new NotifSvc(db);
    } catch (err) {
        return null;
    }
}

async function runForTenant(tenant) {
    let db;
    try {
        db = await getTenantConnection(tenant.databaseName);
    } catch (e) {
        console.warn(`[sla-cron] skip tenant ${tenant.databaseName}: ${e.message}`);
        return;
    }

    const Risk = db.models.Risk || require('../models/Risk')(db);
    const sla = new SlaConfigService(db);
    const svc = new RemediationService(db);
    const notifSvc = getNotifSvc(db);
    const cfg = await sla.get();

    const risks = await Risk.find({
        currentStatus: { $in: ['Remediation In Progress', 'Escalated'] },
        isDeleted: { $ne: true },
        remediationDeadline: { $exists: true, $ne: null }
    });

    for (const risk of risks) {
        try {
            if (risk.currentStatus === 'Remediation In Progress') {
                const dueReminders = sla.checkReminders(risk, cfg);
                for (const reminder of dueReminders) {
                    if (notifSvc) await notifSvc.notifySlaReminder(risk, reminder);
                    risk.remindersSent = risk.remindersSent || [];
                    risk.remindersSent.push({ daysBeforeDeadline: reminder.daysBeforeDeadline, sentAt: new Date() });
                }
                if (dueReminders.length) await risk.save();

                if (sla.shouldEscalate(risk, cfg)) {
                    await svc.escalateRisk(risk, 'SLA deadline exceeded');
                    if (notifSvc) await notifSvc.notifyEscalation(risk);
                }
            }
        } catch (err) {
            console.error(`[sla-cron] risk ${risk.riskId} failed:`, err.message);
        }
    }
}

async function runSLACheck() {
    const started = Date.now();
    console.log('[sla-cron] start');
    try {
        const masterConn = await getMasterConnection();
        const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
        const tenants = await MasterTenant.find({ isActive: true });
        for (const t of tenants) {
            await runForTenant(t);
        }
    } catch (err) {
        console.error('[sla-cron] fatal:', err);
    }
    console.log(`[sla-cron] done in ${Date.now() - started}ms`);
}

function start() {
    // Every day at 00:05 UTC
    cron.schedule('5 0 * * *', runSLACheck, { timezone: 'UTC' });
    console.log('[sla-cron] scheduled: 5 0 * * * UTC');
}

module.exports = { start, runSLACheck };
