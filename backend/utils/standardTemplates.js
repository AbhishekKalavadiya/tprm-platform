/**
 * =============================================================================
 * Standard Questionnaire Templates
 * =============================================================================
 * Common industry standards pre-packaged for quick use.
 */

const SIG_LITE = {
    title: 'Standard Information Gathering (SIG) Lite',
    description: 'A basic set of security controls based on SIG standards. Suitable for low-to-medium risk vendors.',
    type: 'SIG Lite',
    estimatedTime: 45,
    questions: [
        {
            questionId: 'SIG_01',
            text: 'Do you have a formal Information Security Policy approved by management?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Governance',
            weight: 5
        },
        {
            questionId: 'SIG_02',
            text: 'Is there a designated individual responsible for Information Security?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Governance',
            weight: 3
        },
        {
            questionId: 'SIG_03',
            text: 'Do you conduct background checks on all employees prior to hiring?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Human Resources',
            weight: 4
        },
        {
            questionId: 'SIG_04',
            text: 'Are user access rights reviewed periodically?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Access Control',
            weight: 5
        },
        {
            questionId: 'SIG_05',
            text: 'Do you use Multi-Factor Authentication (MFA) for remote access?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Access Control',
            weight: 5
        },
        {
            questionId: 'SIG_06',
            text: 'Is data encrypted at rest and in transit?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Data Protection',
            weight: 5
        },
        {
            questionId: 'SIG_07',
            text: 'Do you have an Incident Response Plan?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Incident Management',
            weight: 4
        }
    ],
    categories: [
        { name: 'Governance', order: 1 },
        { name: 'Human Resources', order: 2 },
        { name: 'Access Control', order: 3 },
        { name: 'Data Protection', order: 4 },
        { name: 'Incident Management', order: 5 }
    ]
};

const ISO_27001 = {
    title: 'ISO 27001 Readiness Assessment',
    description: 'Assessment based on ISO/IEC 27001 Annex A controls.',
    type: 'Standard',
    estimatedTime: 60,
    questions: [
        {
            questionId: 'ISO_A.5.1',
            text: 'Information security policies: Are policies defined and approved?',
            type: 'Yes/No',
            isRequired: true,
            category: 'A.5 Information Security Policies',
            weight: 5
        },
        {
            questionId: 'ISO_A.6.1',
            text: 'Internal organization: Are roles and responsibilities defined?',
            type: 'Yes/No',
            isRequired: true,
            category: 'A.6 Organization of Information Security',
            weight: 3
        },
        {
            questionId: 'ISO_A.8.2',
            text: 'Information classification: Is information classified in terms of legal requirements, value, criticality and sensitivity?',
            type: 'Yes/No',
            isRequired: true,
            category: 'A.8 Asset Management',
            weight: 4
        },
        {
            questionId: 'ISO_A.9.2',
            text: 'User access management: Is there a formal user registration and de-registration process?',
            type: 'Yes/No',
            isRequired: true,
            category: 'A.9 Access Control',
            weight: 5
        },
        {
            questionId: 'ISO_A.12.3',
            text: 'Backup: Are backup copies of information, software and system images taken and tested regularly?',
            type: 'Yes/No',
            isRequired: true,
            category: 'A.12 Operations Security',
            weight: 5
        }
    ],
    categories: [
        { name: 'A.5 Information Security Policies', order: 1 },
        { name: 'A.6 Organization of Information Security', order: 2 },
        { name: 'A.8 Asset Management', order: 3 },
        { name: 'A.9 Access Control', order: 4 },
        { name: 'A.12 Operations Security', order: 5 }
    ]
};

const CAIQ_LITE = {
    title: 'CAIQ Lite (Cloud Security Alliance)',
    description: 'Consensus Assessments Initiative Questionnaire Lite for Cloud Providers.',
    type: 'Standard',
    estimatedTime: 40,
    questions: [
        {
            questionId: 'CAIQ_01',
            text: 'Do you adhere to the CSA Cloud Controls Matrix (CCM)?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Compliance',
            weight: 5
        },
        {
            questionId: 'CAIQ_02',
            text: 'Are tenant data logically separated in the cloud environment?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Data Security',
            weight: 5
        },
        {
            questionId: 'CAIQ_03',
            text: 'Do you provide audit logs to tenants showing access to their data?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Audit Assurance',
            weight: 4
        },
        {
            questionId: 'CAIQ_04',
            text: 'Is penetration testing performed annually?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Vulnerability Management',
            weight: 5
        }
    ],
    categories: [
        { name: 'Compliance', order: 1 },
        { name: 'Data Security', order: 2 },
        { name: 'Audit Assurance', order: 3 },
        { name: 'Vulnerability Management', order: 4 }
    ]
};

const INHERENT_RISK = {
    title: 'Inherent Risk Assessment (Internal)',
    description: 'Internal assessment to determine the inherent risk of a vendor based on data access and criticality.',
    type: 'Custom',
    usageType: 'Inherent',
    estimatedTime: 10,
    questions: [
        {
            questionId: 'IR_01',
            text: 'Will this vendor have access to Personally Identifiable Information (PII) of customers or employees?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Data Sensitivity',
            weight: 5
        },
        {
            questionId: 'IR_02',
            text: 'Will this vendor process or store Protected Health Information (PHI)?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Data Sensitivity',
            weight: 5
        },
        {
            questionId: 'IR_03',
            text: 'Is this vendor critical to business operations (i.e., would failure cause significant downtime)?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Criticality',
            weight: 4
        },
        {
            questionId: 'IR_04',
            text: 'Will this vendor have access to internal production systems or intellectual property?',
            type: 'Yes/No',
            isRequired: true,
            category: 'Access Control',
            weight: 4
        },
        {
            questionId: 'IR_05',
            text: 'What is the estimated annual spend with this vendor?',
            type: 'Single-Select',
            options: [
                { label: '< $10k', value: 'Low' },
                { label: '$10k - $50k', value: 'Medium' },
                { label: '$50k - $250k', value: 'High' },
                { label: '> $250k', value: 'Critical' }
            ],
            isRequired: true,
            category: 'Financial',
            weight: 2
        }
    ],
    categories: [
        { name: 'Data Sensitivity', order: 1 },
        { name: 'Criticality', order: 2 },
        { name: 'Access Control', order: 3 },
        { name: 'Financial', order: 4 }
    ]
};

module.exports = {
    'sig-lite': SIG_LITE,
    'iso-27001': ISO_27001,
    'caiq-lite': CAIQ_LITE,
    'inherent-risk': INHERENT_RISK
};
