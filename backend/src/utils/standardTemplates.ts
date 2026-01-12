/**
 * =============================================================================
 * Standard Questionnaire Templates (TypeScript)
 * =============================================================================
 */

interface QuestionOption {
    value: string;
    label: string;
    score?: number;
}

interface TemplateQuestion {
    questionId: string;
    text: string;
    type: string;
    isRequired: boolean;
    category: string;
    weight: number;
    options?: QuestionOption[];
    order: number;
}

interface Template {
    title: string;
    description: string;
    type: string;
    estimatedTime: number;
    usageType?: string;
    questions: TemplateQuestion[];
    categories: { name: string; order: number }[];
}

const templates: Record<string, Template> = {
    'inherent-risk': {
        title: 'Inherent Risk Assessment Template',
        description: 'Standard template for assessing inherent vendor risk',
        type: 'Custom',
        usageType: 'Inherent',
        estimatedTime: 15,
        questions: [
            {
                questionId: 'IR_Q1',
                text: 'What type of data will this vendor have access to?',
                type: 'Multiple-Select',
                isRequired: true,
                category: 'Data Classification',
                weight: 3,
                options: [
                    { value: 'pii', label: 'Personal Identifiable Information (PII)' },
                    { value: 'phi', label: 'Protected Health Information (PHI)' },
                    { value: 'financial', label: 'Financial Data' },
                    { value: 'internal', label: 'Internal Business Data' },
                    { value: 'public', label: 'Public Data Only' }
                ],
                order: 0
            }
        ],
        categories: [{ name: 'Data Classification', order: 0 }]
    }
};

export default templates;
