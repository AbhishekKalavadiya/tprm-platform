/**
 * =============================================================================
 * Onboarding Helper (TypeScript)
 * =============================================================================
 */

import mongoose from 'mongoose';
import Questionnaire from '../models/Questionnaire';

const ensureInherentRiskTemplate = async (
    tenantId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId
) => {
    // Check for existing inherent risk questionnaire
    let questionnaire = await Questionnaire.findOne({
        tenantId,
        usageType: 'Inherent',
        isActive: true
    });

    if (!questionnaire) {
        // Create default inherent risk questionnaire
        questionnaire = await Questionnaire.create({
            tenantId,
            title: 'Inherent Risk Assessment',
            description: 'Standard inherent risk assessment template',
            type: 'Custom',
            usageType: 'Inherent',
            estimatedTime: 15,
            isActive: true,
            createdBy: userId,
            questions: [
                {
                    questionId: 'IR_Q1',
                    text: 'What type of data will this vendor have access to?',
                    type: 'Multiple-Select',
                    isRequired: true,
                    category: 'Data Classification',
                    weight: 3,
                    order: 0
                }
            ]
        });
    }

    return questionnaire;
};

export default ensureInherentRiskTemplate;
