/**
 * Remediation Template Service — CRUD + suggestions.
 */
class RemediationTemplateService {
    constructor(db) {
        this.db = db;
        this.RemediationTemplate = db.models.RemediationTemplate || require('../models/RemediationTemplate')(db);
    }

    async list(filters = {}) {
        const q = { isActive: true };
        if (filters.riskTypeId) q.riskTypeId = filters.riskTypeId;
        if (filters.riskCategoryId) q.riskCategoryId = filters.riskCategoryId;
        if (filters.riskLevel) q.riskLevels = filters.riskLevel;
        return this.RemediationTemplate.find(q).sort({ usageCount: -1, name: 1 });
    }

    async get(id) {
        return this.RemediationTemplate.findById(id);
    }

    async create(data, userId) {
        const templateId = await this.RemediationTemplate.generateTemplateId();
        const template = new this.RemediationTemplate({
            ...data,
            templateId,
            createdBy: userId,
            isActive: true
        });
        await template.save();
        return template;
    }

    async update(id, data) {
        const t = await this.RemediationTemplate.findById(id);
        if (!t) { const e = new Error('TEMPLATE_NOT_FOUND'); e.code = 'TEMPLATE_NOT_FOUND'; throw e; }
        const { templateId, createdBy, usageCount, ...rest } = data;
        Object.assign(t, rest);
        await t.save();
        return t;
    }

    async softDelete(id) {
        const t = await this.RemediationTemplate.findById(id);
        if (!t) { const e = new Error('TEMPLATE_NOT_FOUND'); e.code = 'TEMPLATE_NOT_FOUND'; throw e; }
        t.isActive = false;
        await t.save();
        return t;
    }

    async suggestForRisk(riskTypeId, riskCategoryId, riskLevel) {
        return this.RemediationTemplate.find({
            isActive: true,
            $or: [
                { riskTypeId, riskCategoryId, riskLevels: riskLevel },
                { riskTypeId, riskLevels: riskLevel },
                { riskTypeId }
            ]
        }).sort({ usageCount: -1 }).limit(5);
    }
}

module.exports = RemediationTemplateService;
