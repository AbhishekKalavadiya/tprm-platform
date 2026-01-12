const { Questionnaire } = require('../models');
const templates = require('./standardTemplates');

/**
 * Ensures the Inherent Risk Questionnaire exists for the given tenant.
 * If not, creates it from the standard template.
 * @param {string} tenantId 
 * @param {string} userId - ID of the user triggering the action (for createdBy)
 * @returns {Promise<Object>} The questionnaire document
 */
const ensureInherentRiskTemplate = async (tenantId, userId) => {
    // Try to find existing active Inherent Risk template for this tenant
    let questionnaire = await Questionnaire.findOne({
        tenantId,
        usageType: 'Inherent',
        isActive: true
    });

    if (questionnaire) return questionnaire;

    // If not found, create it from standard template
    const template = templates['inherent-risk'];
    if (!template) throw new Error('Standard Inherent Risk template not found');

    questionnaire = await Questionnaire.create({
        title: template.title,
        description: template.description,
        type: template.type,
        usageType: template.usageType,
        estimatedTime: template.estimatedTime,
        questions: template.questions,
        categories: template.categories,
        tenantId,
        createdBy: userId,
        isActive: true,
        isTemplate: true
    });

    return questionnaire;
};

module.exports = ensureInherentRiskTemplate;
