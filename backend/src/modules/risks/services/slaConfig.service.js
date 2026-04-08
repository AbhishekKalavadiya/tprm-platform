/**
 * SLA configuration + computation service.
 * Used by cron job and risk lifecycle code.
 */
const DEFAULT_SLA = {
    escalationEnabled: true,
    critical: { responseDeadlineDays: 3, reminderSchedule: [{ daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    high:     { responseDeadlineDays: 7, reminderSchedule: [{ daysBeforeDeadline: 3, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    medium:   { responseDeadlineDays: 14, reminderSchedule: [{ daysBeforeDeadline: 7, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    low:      { responseDeadlineDays: 30, reminderSchedule: [{ daysBeforeDeadline: 7, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    escalationNotificationType: 'both'
};

class SlaConfigService {
    constructor(db) {
        this.db = db;
        this.TenantConfig = db.models.TenantConfig || require('../../shared/models/TenantConfig')(db);
    }

    async get() {
        const config = await this.TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config || !config.remediationSLA || !config.remediationSLA.critical) {
            return DEFAULT_SLA;
        }
        return config.remediationSLA;
    }

    async update(partial, userId) {
        let config = await this.TenantConfig.findOne();
        if (!config) config = new this.TenantConfig({ tenantId: 'default' });
        config.remediationSLA = { ...DEFAULT_SLA, ...(config.remediationSLA || {}), ...partial };
        config.updatedBy = userId;
        await config.save();
        return config.remediationSLA;
    }

    checkReminders(risk, slaConfig) {
        const levelKey = (risk.riskLevel || 'Medium').toLowerCase();
        const levelCfg = slaConfig[levelKey];
        if (!levelCfg || !risk.remediationDeadline) return [];

        const now = new Date();
        const deadline = new Date(risk.remediationDeadline);
        const daysRemaining = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));

        const sentSet = new Set((risk.remindersSent || []).map(r => r.daysBeforeDeadline));
        return (levelCfg.reminderSchedule || []).filter(r =>
            r.daysBeforeDeadline === daysRemaining && !sentSet.has(r.daysBeforeDeadline)
        );
    }

    shouldEscalate(risk, slaConfig) {
        if (!slaConfig.escalationEnabled) return false;
        const levelKey = (risk.riskLevel || 'Medium').toLowerCase();
        const levelCfg = slaConfig[levelKey];
        if (!levelCfg || !levelCfg.escalationEnabled) return false;
        if (!risk.remediationDeadline) return false;
        return new Date() >= new Date(risk.remediationDeadline);
    }
}

SlaConfigService.DEFAULT_SLA = DEFAULT_SLA;
module.exports = SlaConfigService;
