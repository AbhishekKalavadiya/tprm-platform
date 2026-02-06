const templates = require('./standardTemplates');
const QuestionnaireSchema = require('../models/Questionnaire').schema;

/**
 * Ensures the Inherent Risk Questionnaire exists for the given tenant.
 * If not, creates it from the standard template.
 * @param {Object} req - Express request object (has req.tenantDb)
 * @param {string} userId - ID of the user triggering the action (for createdBy)
 * @returns {Promise<Object>} The questionnaire document
 */
const ensureInherentRiskTemplate = async (req, userId) => {
    // Get Questionnaire model from tenant database
    const Questionnaire = req.tenantDb.model('Questionnaire', QuestionnaireSchema);

    // Priority 1: Find the DEFAULT Inherent questionnaire
    let questionnaire = await Questionnaire.findOne({
        usageType: 'Inherent',
        isDefault: true,
        isActive: true
    });

    // Priority 2: Find any active Inherent questionnaire
    if (!questionnaire) {
        questionnaire = await Questionnaire.findOne({
            usageType: 'Inherent',
            isActive: true
        });
    }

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
        createdBy: userId,
        isActive: true,
        isTemplate: true
    });

    return questionnaire;
};

module.exports = ensureInherentRiskTemplate;
