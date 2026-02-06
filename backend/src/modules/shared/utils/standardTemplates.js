/**
 * =============================================================================
 * Standard Questionnaire Templates - Comprehensive SIG Templates
 * =============================================================================
 * Based on Shared Assessments SIG framework domains
 */

const SIG_LITE = {
    title: 'SIG Lite - Standardized Information Gathering',
    description: 'Streamlined vendor assessment covering 19 key risk domains with ~125 questions. Ideal for low-to-medium risk third parties.',
    type: 'SIG Lite',
    usageType: 'Vendor',
    estimatedTime: 60,
    questions: [
        // Enterprise Risk Management (ERM)
        { questionId: 'SL_ERM_01', text: 'Does your organization have a formal enterprise risk management program?', type: 'Yes/No', isRequired: true, category: 'Enterprise Risk Management', weight: 5, helpText: 'Include documented policies and assigned ownership' },
        { questionId: 'SL_ERM_02', text: 'Is there a risk assessment program that identifies and prioritizes risks?', type: 'Yes/No', isRequired: true, category: 'Enterprise Risk Management', weight: 4, helpText: 'Regular risk assessments with documented findings' },
        { questionId: 'SL_ERM_03', text: 'Are risks periodically reviewed and updated by a designated committee?', type: 'Yes/No', isRequired: true, category: 'Enterprise Risk Management', weight: 4 },
        { questionId: 'SL_ERM_04', text: 'Is there a formalized process for risk ownership assignment?', type: 'Yes/No', isRequired: true, category: 'Enterprise Risk Management', weight: 3 },
        { questionId: 'SL_ERM_05', text: 'Are risk treatment plans integrated into strategic planning?', type: 'Yes/No', isRequired: true, category: 'Enterprise Risk Management', weight: 3 },

        // Security Policy
        { questionId: 'SL_SP_01', text: 'Has an information security policy been approved by management?', type: 'Yes/No', isRequired: true, category: 'Security Policy', weight: 5 },
        { questionId: 'SL_SP_02', text: 'Is the security policy communicated to all relevant stakeholders?', type: 'Yes/No', isRequired: true, category: 'Security Policy', weight: 4 },
        { questionId: 'SL_SP_03', text: 'Is the security policy reviewed at least annually?', type: 'Yes/No', isRequired: true, category: 'Security Policy', weight: 4 },
        { questionId: 'SL_SP_04', text: 'Is there a designated individual responsible for information security?', type: 'Yes/No', isRequired: true, category: 'Security Policy', weight: 5 },
        { questionId: 'SL_SP_05', text: 'Are security policies aligned with industry standards (ISO 27001, NIST, etc.)?', type: 'Yes/No', isRequired: false, category: 'Security Policy', weight: 3 },

        // Access Control
        { questionId: 'SL_AC_01', text: 'Is there a formal user registration and de-registration process?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 5 },
        { questionId: 'SL_AC_02', text: 'Are user access rights reviewed periodically (at least quarterly)?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 5 },
        { questionId: 'SL_AC_03', text: 'Is Multi-Factor Authentication (MFA) required for remote access?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 5, helpText: 'MFA for VPN, email, and critical systems' },
        { questionId: 'SL_AC_04', text: 'Is MFA required for privileged/administrative access?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 5 },
        { questionId: 'SL_AC_05', text: 'Is there a password policy enforcing complexity and rotation?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },
        { questionId: 'SL_AC_06', text: 'Is the principle of least privilege applied to user access?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },
        { questionId: 'SL_AC_07', text: 'Are privileged accounts managed separately from regular accounts?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },

        // Application Security
        { questionId: 'SL_AS_01', text: 'Is there a secure software development lifecycle (SDLC) in place?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 5 },
        { questionId: 'SL_AS_02', text: 'Are security code reviews performed before production deployment?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 4 },
        { questionId: 'SL_AS_03', text: 'Is application security testing (SAST/DAST) performed regularly?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 5 },
        { questionId: 'SL_AS_04', text: 'Are third-party libraries and dependencies monitored for vulnerabilities?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 4 },
        { questionId: 'SL_AS_05', text: 'Is input validation implemented to prevent injection attacks?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 5 },

        // Asset and Information Management
        { questionId: 'SL_AIM_01', text: 'Is there an asset inventory that is regularly maintained?', type: 'Yes/No', isRequired: true, category: 'Asset Management', weight: 4 },
        { questionId: 'SL_AIM_02', text: 'Is data classified based on sensitivity and criticality?', type: 'Yes/No', isRequired: true, category: 'Asset Management', weight: 5 },
        { questionId: 'SL_AIM_03', text: 'Are data handling procedures defined for each classification level?', type: 'Yes/No', isRequired: true, category: 'Asset Management', weight: 4 },
        { questionId: 'SL_AIM_04', text: 'Is there a process for secure disposal of assets and data?', type: 'Yes/No', isRequired: true, category: 'Asset Management', weight: 4 },

        // Cloud Hosting Services
        { questionId: 'SL_CHS_01', text: 'Do you use cloud services for hosting customer data?', type: 'Yes/No', isRequired: true, category: 'Cloud Services', weight: 3 },
        { questionId: 'SL_CHS_02', text: 'Are cloud providers evaluated for security compliance?', type: 'Yes/No', isRequired: true, category: 'Cloud Services', weight: 5 },
        { questionId: 'SL_CHS_03', text: 'Is data encrypted in cloud environments (at rest and in transit)?', type: 'Yes/No', isRequired: true, category: 'Cloud Services', weight: 5 },
        { questionId: 'SL_CHS_04', text: 'Are cloud access controls managed with identity federation (SSO)?', type: 'Yes/No', isRequired: false, category: 'Cloud Services', weight: 3 },
        { questionId: 'SL_CHS_05', text: 'Is there a process to monitor cloud security configurations?', type: 'Yes/No', isRequired: true, category: 'Cloud Services', weight: 4 },

        // Compliance Management
        { questionId: 'SL_CM_01', text: 'Do you maintain any security certifications (SOC2, ISO 27001, etc.)?', type: 'Multiple-Select', options: [{ label: 'SOC 2 Type I', value: 'soc2_t1' }, { label: 'SOC 2 Type II', value: 'soc2_t2' }, { label: 'ISO 27001', value: 'iso27001' }, { label: 'PCI DSS', value: 'pci' }, { label: 'HIPAA', value: 'hipaa' }, { label: 'FedRAMP', value: 'fedramp' }, { label: 'None', value: 'none' }], isRequired: true, category: 'Compliance', weight: 5 },
        { questionId: 'SL_CM_02', text: 'Are compliance requirements regularly reviewed and updated?', type: 'Yes/No', isRequired: true, category: 'Compliance', weight: 4 },
        { questionId: 'SL_CM_03', text: 'Is there a process to track regulatory changes affecting security?', type: 'Yes/No', isRequired: true, category: 'Compliance', weight: 4 },
        { questionId: 'SL_CM_04', text: 'Are internal audits conducted at least annually?', type: 'Yes/No', isRequired: true, category: 'Compliance', weight: 4 },

        // Cybersecurity Incident Management
        { questionId: 'SL_CIM_01', text: 'Is there a documented incident response plan?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 5 },
        { questionId: 'SL_CIM_02', text: 'Is the incident response plan tested at least annually?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 5 },
        { questionId: 'SL_CIM_03', text: 'Is there a designated incident response team?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 4 },
        { questionId: 'SL_CIM_04', text: 'Are security incidents logged and tracked to resolution?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 4 },
        { questionId: 'SL_CIM_05', text: 'Is there a process to notify affected parties after a breach?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 5 },
        { questionId: 'SL_CIM_06', text: 'What is your target time to notify customers of a security incident?', type: 'Single-Select', options: [{ label: 'Within 24 hours', value: '24h' }, { label: 'Within 48 hours', value: '48h' }, { label: 'Within 72 hours', value: '72h' }, { label: 'Per contractual terms', value: 'contract' }], isRequired: true, category: 'Incident Management', weight: 4 },

        // Endpoint Security
        { questionId: 'SL_ES_01', text: 'Is endpoint protection (antivirus/EDR) deployed on all devices?', type: 'Yes/No', isRequired: true, category: 'Endpoint Security', weight: 5 },
        { questionId: 'SL_ES_02', text: 'Are endpoint protection signatures updated automatically?', type: 'Yes/No', isRequired: true, category: 'Endpoint Security', weight: 4 },
        { questionId: 'SL_ES_03', text: 'Is full-disk encryption enabled on all laptops/workstations?', type: 'Yes/No', isRequired: true, category: 'Endpoint Security', weight: 5 },
        { questionId: 'SL_ES_04', text: 'Are mobile devices managed through an MDM solution?', type: 'Yes/No', isRequired: false, category: 'Endpoint Security', weight: 3 },

        // Human Resources Security
        { questionId: 'SL_HRS_01', text: 'Are background checks conducted for all employees?', type: 'Yes/No', isRequired: true, category: 'Human Resources', weight: 4 },
        { questionId: 'SL_HRS_02', text: 'Is security awareness training provided to all employees?', type: 'Yes/No', isRequired: true, category: 'Human Resources', weight: 5 },
        { questionId: 'SL_HRS_03', text: 'Is security training conducted at least annually?', type: 'Yes/No', isRequired: true, category: 'Human Resources', weight: 4 },
        { questionId: 'SL_HRS_04', text: 'Are employees required to acknowledge acceptable use policies?', type: 'Yes/No', isRequired: true, category: 'Human Resources', weight: 3 },
        { questionId: 'SL_HRS_05', text: 'Is there a process to revoke access upon employee termination?', type: 'Yes/No', isRequired: true, category: 'Human Resources', weight: 5 },

        // IT Operations Management
        { questionId: 'SL_ITOM_01', text: 'Is there a change management process for IT systems?', type: 'Yes/No', isRequired: true, category: 'IT Operations', weight: 4 },
        { questionId: 'SL_ITOM_02', text: 'Are changes tested before production deployment?', type: 'Yes/No', isRequired: true, category: 'IT Operations', weight: 4 },
        { questionId: 'SL_ITOM_03', text: 'Is there a patch management program with defined SLAs?', type: 'Yes/No', isRequired: true, category: 'IT Operations', weight: 5 },
        { questionId: 'SL_ITOM_04', text: 'Are critical patches applied within 30 days?', type: 'Yes/No', isRequired: true, category: 'IT Operations', weight: 5 },
        { questionId: 'SL_ITOM_05', text: 'Is system logging and monitoring in place?', type: 'Yes/No', isRequired: true, category: 'IT Operations', weight: 5 },

        // Network Security
        { questionId: 'SL_NS_01', text: 'Are firewalls deployed at network boundaries?', type: 'Yes/No', isRequired: true, category: 'Network Security', weight: 5 },
        { questionId: 'SL_NS_02', text: 'Is network traffic monitored for suspicious activity?', type: 'Yes/No', isRequired: true, category: 'Network Security', weight: 5 },
        { questionId: 'SL_NS_03', text: 'Is network segmentation implemented to isolate sensitive systems?', type: 'Yes/No', isRequired: true, category: 'Network Security', weight: 5 },
        { questionId: 'SL_NS_04', text: 'Are wireless networks secured with WPA3 or equivalent?', type: 'Yes/No', isRequired: true, category: 'Network Security', weight: 4 },
        { questionId: 'SL_NS_05', text: 'Is intrusion detection/prevention (IDS/IPS) deployed?', type: 'Yes/No', isRequired: true, category: 'Network Security', weight: 4 },

        // Nth-Party Management
        { questionId: 'SL_NPM_01', text: 'Do you assess the security of your critical subcontractors?', type: 'Yes/No', isRequired: true, category: 'Nth-Party Management', weight: 5 },
        { questionId: 'SL_NPM_02', text: 'Is there a process to approve and monitor subcontractors?', type: 'Yes/No', isRequired: true, category: 'Nth-Party Management', weight: 4 },
        { questionId: 'SL_NPM_03', text: 'Are subcontractors contractually required to meet security standards?', type: 'Yes/No', isRequired: true, category: 'Nth-Party Management', weight: 4 },

        // Operational Resilience
        { questionId: 'SL_OR_01', text: 'Is there a documented Business Continuity Plan (BCP)?', type: 'Yes/No', isRequired: true, category: 'Operational Resilience', weight: 5 },
        { questionId: 'SL_OR_02', text: 'Is the BCP tested at least annually?', type: 'Yes/No', isRequired: true, category: 'Operational Resilience', weight: 5 },
        { questionId: 'SL_OR_03', text: 'Is there a documented Disaster Recovery Plan (DRP)?', type: 'Yes/No', isRequired: true, category: 'Operational Resilience', weight: 5 },
        { questionId: 'SL_OR_04', text: 'Are backups performed regularly and tested for restoration?', type: 'Yes/No', isRequired: true, category: 'Operational Resilience', weight: 5 },
        { questionId: 'SL_OR_05', text: 'What is your Recovery Time Objective (RTO)?', type: 'Single-Select', options: [{ label: '< 1 hour', value: '1h' }, { label: '1-4 hours', value: '4h' }, { label: '4-24 hours', value: '24h' }, { label: '> 24 hours', value: '24h+' }], isRequired: true, category: 'Operational Resilience', weight: 4 },

        // Physical Security
        { questionId: 'SL_PS_01', text: 'Is physical access to facilities controlled (badges, biometrics)?', type: 'Yes/No', isRequired: true, category: 'Physical Security', weight: 4 },
        { questionId: 'SL_PS_02', text: 'Are data centers physically secured with restricted access?', type: 'Yes/No', isRequired: true, category: 'Physical Security', weight: 5 },
        { questionId: 'SL_PS_03', text: 'Is video surveillance in place for sensitive areas?', type: 'Yes/No', isRequired: true, category: 'Physical Security', weight: 3 },
        { questionId: 'SL_PS_04', text: 'Are environmental controls (fire suppression, HVAC) in place?', type: 'Yes/No', isRequired: true, category: 'Physical Security', weight: 4 },

        // Privacy Management
        { questionId: 'SL_PM_01', text: 'Is there a documented privacy policy?', type: 'Yes/No', isRequired: true, category: 'Privacy', weight: 5 },
        { questionId: 'SL_PM_02', text: 'Is personal data processed in compliance with GDPR/CCPA?', type: 'Yes/No', isRequired: true, category: 'Privacy', weight: 5 },
        { questionId: 'SL_PM_03', text: 'Is there a process for data subject access requests?', type: 'Yes/No', isRequired: true, category: 'Privacy', weight: 4 },
        { questionId: 'SL_PM_04', text: 'Is consent obtained before collecting personal data?', type: 'Yes/No', isRequired: true, category: 'Privacy', weight: 4 },
        { questionId: 'SL_PM_05', text: 'Is there a data retention and deletion policy?', type: 'Yes/No', isRequired: true, category: 'Privacy', weight: 4 },

        // Server Security
        { questionId: 'SL_SS_01', text: 'Are servers hardened according to industry benchmarks (CIS)?', type: 'Yes/No', isRequired: true, category: 'Server Security', weight: 5 },
        { questionId: 'SL_SS_02', text: 'Are unnecessary services and ports disabled on servers?', type: 'Yes/No', isRequired: true, category: 'Server Security', weight: 4 },
        { questionId: 'SL_SS_03', text: 'Is administrative access to servers logged and monitored?', type: 'Yes/No', isRequired: true, category: 'Server Security', weight: 5 },

        // Threat Management
        { questionId: 'SL_TM_01', text: 'Is vulnerability scanning performed at least quarterly?', type: 'Yes/No', isRequired: true, category: 'Threat Management', weight: 5 },
        { questionId: 'SL_TM_02', text: 'Is penetration testing performed at least annually?', type: 'Yes/No', isRequired: true, category: 'Threat Management', weight: 5 },
        { questionId: 'SL_TM_03', text: 'Is there a process to track and remediate vulnerabilities?', type: 'Yes/No', isRequired: true, category: 'Threat Management', weight: 5 },
        { questionId: 'SL_TM_04', text: 'Is threat intelligence used to inform security decisions?', type: 'Yes/No', isRequired: false, category: 'Threat Management', weight: 3 },

        // Data Protection
        { questionId: 'SL_DP_01', text: 'Is data encrypted at rest?', type: 'Yes/No', isRequired: true, category: 'Data Protection', weight: 5 },
        { questionId: 'SL_DP_02', text: 'Is data encrypted in transit (TLS 1.2+)?', type: 'Yes/No', isRequired: true, category: 'Data Protection', weight: 5 },
        { questionId: 'SL_DP_03', text: 'Are encryption keys managed securely?', type: 'Yes/No', isRequired: true, category: 'Data Protection', weight: 5 },
        { questionId: 'SL_DP_04', text: 'Is there a data loss prevention (DLP) solution in place?', type: 'Yes/No', isRequired: false, category: 'Data Protection', weight: 4 },

        // ESG (Environmental, Social, Governance)
        { questionId: 'SL_ESG_01', text: 'Does your organization have documented ESG policies?', type: 'Yes/No', isRequired: false, category: 'ESG', weight: 2 },
        { questionId: 'SL_ESG_02', text: 'Is there a code of ethics or conduct for employees?', type: 'Yes/No', isRequired: true, category: 'ESG', weight: 3 },
        { questionId: 'SL_ESG_03', text: 'Are sustainability practices considered in operations?', type: 'Yes/No', isRequired: false, category: 'ESG', weight: 2 }
    ],
    categories: [
        { name: 'Enterprise Risk Management', order: 1, description: 'Overall risk governance and management framework' },
        { name: 'Security Policy', order: 2, description: 'Information security policies and leadership' },
        { name: 'Access Control', order: 3, description: 'User access management and authentication' },
        { name: 'Application Security', order: 4, description: 'Secure development and application testing' },
        { name: 'Asset Management', order: 5, description: 'Asset inventory and data classification' },
        { name: 'Cloud Services', order: 6, description: 'Cloud hosting security and configuration' },
        { name: 'Compliance', order: 7, description: 'Regulatory and standards compliance' },
        { name: 'Incident Management', order: 8, description: 'Security incident response and notification' },
        { name: 'Endpoint Security', order: 9, description: 'Endpoint protection and device management' },
        { name: 'Human Resources', order: 10, description: 'Personnel security and training' },
        { name: 'IT Operations', order: 11, description: 'Change management and patching' },
        { name: 'Network Security', order: 12, description: 'Network protection and monitoring' },
        { name: 'Nth-Party Management', order: 13, description: 'Subcontractor and supply chain security' },
        { name: 'Operational Resilience', order: 14, description: 'Business continuity and disaster recovery' },
        { name: 'Physical Security', order: 15, description: 'Physical access and environmental controls' },
        { name: 'Privacy', order: 16, description: 'Data privacy and protection compliance' },
        { name: 'Server Security', order: 17, description: 'Server hardening and administration' },
        { name: 'Threat Management', order: 18, description: 'Vulnerability and threat assessment' },
        { name: 'Data Protection', order: 19, description: 'Encryption and data security' },
        { name: 'ESG', order: 20, description: 'Environmental, Social, and Governance' }
    ]
};

const SIG_CORE = {
    title: 'SIG Core - Comprehensive Security Assessment',
    description: 'Full vendor assessment with 850+ questions across all risk domains. For high-risk or critical third parties handling sensitive data.',
    type: 'SIG Core',
    usageType: 'Vendor',
    estimatedTime: 240,
    questions: [
        // Note: SIG Core contains 850+ questions. This is a representative subset.
        // Full implementation would require the complete SIG Core questionnaire from Shared Assessments.
        ...SIG_LITE.questions.map(q => ({ ...q, questionId: q.questionId.replace('SL_', 'SC_') })),

        // Additional detailed questions for Core
        { questionId: 'SC_AC_08', text: 'Are service accounts managed with unique credentials?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },
        { questionId: 'SC_AC_09', text: 'Is there automated deprovisioning when employees leave?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },
        { questionId: 'SC_AC_10', text: 'Are role-based access controls (RBAC) implemented?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },

        { questionId: 'SC_AS_06', text: 'Is there a bug bounty or vulnerability disclosure program?', type: 'Yes/No', isRequired: false, category: 'Application Security', weight: 3 },
        { questionId: 'SC_AS_07', text: 'Are API endpoints secured with authentication and rate limiting?', type: 'Yes/No', isRequired: true, category: 'Application Security', weight: 5 },

        { questionId: 'SC_CIM_07', text: 'Is there a 24/7 security operations center (SOC)?', type: 'Yes/No', isRequired: false, category: 'Incident Management', weight: 4 },
        { questionId: 'SC_CIM_08', text: 'Are tabletop exercises conducted for incident response?', type: 'Yes/No', isRequired: true, category: 'Incident Management', weight: 4 },

        { questionId: 'SC_LOG_01', text: 'Are security logs retained for at least 12 months?', type: 'Yes/No', isRequired: true, category: 'Logging & Monitoring', weight: 5 },
        { questionId: 'SC_LOG_02', text: 'Is there a SIEM solution for log correlation?', type: 'Yes/No', isRequired: false, category: 'Logging & Monitoring', weight: 4 },
        { questionId: 'SC_LOG_03', text: 'Are alerts configured for security-relevant events?', type: 'Yes/No', isRequired: true, category: 'Logging & Monitoring', weight: 5 }
    ],
    categories: [
        ...SIG_LITE.categories,
        { name: 'Logging & Monitoring', order: 21, description: 'Security event logging and correlation' }
    ]
};

const ISO_27001 = {
    title: 'ISO 27001 Readiness Assessment',
    description: 'Assessment based on ISO/IEC 27001:2022 Annex A controls for ISMS readiness.',
    type: 'ISO 27001',
    usageType: 'Vendor',
    estimatedTime: 90,
    questions: [
        { questionId: 'ISO_5.1', text: 'Are information security policies defined, approved, and communicated?', type: 'Yes/No', isRequired: true, category: 'A.5 Organizational Controls', weight: 5 },
        { questionId: 'ISO_5.2', text: 'Are information security roles and responsibilities defined?', type: 'Yes/No', isRequired: true, category: 'A.5 Organizational Controls', weight: 5 },
        { questionId: 'ISO_5.3', text: 'Is there segregation of duties to reduce fraud risk?', type: 'Yes/No', isRequired: true, category: 'A.5 Organizational Controls', weight: 4 },
        { questionId: 'ISO_5.4', text: 'Is management responsible and accountable for security?', type: 'Yes/No', isRequired: true, category: 'A.5 Organizational Controls', weight: 5 },
        { questionId: 'ISO_5.5', text: 'Is contact maintained with relevant authorities?', type: 'Yes/No', isRequired: false, category: 'A.5 Organizational Controls', weight: 3 },
        { questionId: 'ISO_5.6', text: 'Is contact maintained with special interest groups?', type: 'Yes/No', isRequired: false, category: 'A.5 Organizational Controls', weight: 2 },
        { questionId: 'ISO_5.7', text: 'Is threat intelligence collected and analyzed?', type: 'Yes/No', isRequired: true, category: 'A.5 Organizational Controls', weight: 4 },

        { questionId: 'ISO_6.1', text: 'Are employees screened before hiring?', type: 'Yes/No', isRequired: true, category: 'A.6 People Controls', weight: 4 },
        { questionId: 'ISO_6.2', text: 'Are terms and conditions of employment documented?', type: 'Yes/No', isRequired: true, category: 'A.6 People Controls', weight: 4 },
        { questionId: 'ISO_6.3', text: 'Is security awareness training provided?', type: 'Yes/No', isRequired: true, category: 'A.6 People Controls', weight: 5 },
        { questionId: 'ISO_6.4', text: 'Is there a disciplinary process for policy violations?', type: 'Yes/No', isRequired: true, category: 'A.6 People Controls', weight: 4 },
        { questionId: 'ISO_6.5', text: 'Are responsibilities defined for termination/change?', type: 'Yes/No', isRequired: true, category: 'A.6 People Controls', weight: 5 },

        { questionId: 'ISO_7.1', text: 'Are physical security perimeters defined?', type: 'Yes/No', isRequired: true, category: 'A.7 Physical Controls', weight: 4 },
        { questionId: 'ISO_7.2', text: 'Are secure areas protected by entry controls?', type: 'Yes/No', isRequired: true, category: 'A.7 Physical Controls', weight: 5 },
        { questionId: 'ISO_7.3', text: 'Is there physical security for offices, rooms, and facilities?', type: 'Yes/No', isRequired: true, category: 'A.7 Physical Controls', weight: 4 },
        { questionId: 'ISO_7.4', text: 'Is there physical security monitoring?', type: 'Yes/No', isRequired: true, category: 'A.7 Physical Controls', weight: 4 },

        { questionId: 'ISO_8.1', text: 'Are user endpoints protected?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.2', text: 'Are privileged access rights controlled?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.3', text: 'Is information access restricted appropriately?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.4', text: 'Is source code access restricted?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.5', text: 'Is authentication information protected?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.6', text: 'Is there capacity management?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 3 },
        { questionId: 'ISO_8.7', text: 'Is there protection against malware?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.8', text: 'Are technical vulnerabilities managed?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.9', text: 'Is configuration management in place?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.10', text: 'Is information deleted when no longer needed?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.11', text: 'Is data masked where appropriate?', type: 'Yes/No', isRequired: false, category: 'A.8 Technological Controls', weight: 3 },
        { questionId: 'ISO_8.12', text: 'Is data leakage prevention implemented?', type: 'Yes/No', isRequired: false, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.13', text: 'Is information backed up?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.14', text: 'Is there redundancy of information processing?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.15', text: 'Is logging implemented?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.16', text: 'Are monitoring activities conducted?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.17', text: 'Is clock synchronization in place?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 3 },
        { questionId: 'ISO_8.18', text: 'Is use of privileged utility programs controlled?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.19', text: 'Is software installation controlled?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.20', text: 'Is network security managed?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.21', text: 'Are network services secured?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.22', text: 'Are networks segregated?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.23', text: 'Is web filtering applied?', type: 'Yes/No', isRequired: false, category: 'A.8 Technological Controls', weight: 3 },
        { questionId: 'ISO_8.24', text: 'Is cryptography used appropriately?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.25', text: 'Is there a secure development life cycle?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.26', text: 'Are application security requirements defined?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.27', text: 'Is secure system architecture in place?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.28', text: 'Is secure coding practiced?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.29', text: 'Is security testing conducted in development?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.30', text: 'Is outsourced development secured?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.31', text: 'Are development, test, and production separated?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.32', text: 'Is change management implemented?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 5 },
        { questionId: 'ISO_8.33', text: 'Is test information protected?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 },
        { questionId: 'ISO_8.34', text: 'Are audit systems protected?', type: 'Yes/No', isRequired: true, category: 'A.8 Technological Controls', weight: 4 }
    ],
    categories: [
        { name: 'A.5 Organizational Controls', order: 1, description: 'Policies and organizational responsibilities' },
        { name: 'A.6 People Controls', order: 2, description: 'Human resource security' },
        { name: 'A.7 Physical Controls', order: 3, description: 'Physical and environmental security' },
        { name: 'A.8 Technological Controls', order: 4, description: 'Technical security controls' }
    ]
};

const CAIQ_LITE = {
    title: 'CAIQ Lite - Cloud Security Alliance',
    description: 'Consensus Assessments Initiative Questionnaire for evaluating cloud service providers.',
    type: 'CAIQ Lite',
    usageType: 'Vendor',
    estimatedTime: 45,
    questions: [
        { questionId: 'CAIQ_AAC_01', text: 'Do you adhere to the CSA Cloud Controls Matrix (CCM)?', type: 'Yes/No', isRequired: true, category: 'Audit & Assurance', weight: 5 },
        { questionId: 'CAIQ_AAC_02', text: 'Are independent security assessments conducted annually?', type: 'Yes/No', isRequired: true, category: 'Audit & Assurance', weight: 5 },
        { questionId: 'CAIQ_AAC_03', text: 'Are audit reports shared with customers upon request?', type: 'Yes/No', isRequired: true, category: 'Audit & Assurance', weight: 4 },

        { questionId: 'CAIQ_DSI_01', text: 'Is tenant data logically separated in multi-tenant environments?', type: 'Yes/No', isRequired: true, category: 'Data Security', weight: 5 },
        { questionId: 'CAIQ_DSI_02', text: 'Is customer data encrypted at rest?', type: 'Yes/No', isRequired: true, category: 'Data Security', weight: 5 },
        { questionId: 'CAIQ_DSI_03', text: 'Is data classified by sensitivity?', type: 'Yes/No', isRequired: true, category: 'Data Security', weight: 4 },
        { questionId: 'CAIQ_DSI_04', text: 'Is there a data retention policy?', type: 'Yes/No', isRequired: true, category: 'Data Security', weight: 4 },

        { questionId: 'CAIQ_IAM_01', text: 'Is role-based access control implemented?', type: 'Yes/No', isRequired: true, category: 'Identity & Access', weight: 5 },
        { questionId: 'CAIQ_IAM_02', text: 'Is multi-factor authentication supported?', type: 'Yes/No', isRequired: true, category: 'Identity & Access', weight: 5 },
        { questionId: 'CAIQ_IAM_03', text: 'Is there federated identity management (SSO)?', type: 'Yes/No', isRequired: false, category: 'Identity & Access', weight: 4 },

        { questionId: 'CAIQ_IVS_01', text: 'Are networks segmented between tenants?', type: 'Yes/No', isRequired: true, category: 'Infrastructure Security', weight: 5 },
        { questionId: 'CAIQ_IVS_02', text: 'Is penetration testing performed at least annually?', type: 'Yes/No', isRequired: true, category: 'Infrastructure Security', weight: 5 },
        { questionId: 'CAIQ_IVS_03', text: 'Are vulnerability scans performed regularly?', type: 'Yes/No', isRequired: true, category: 'Infrastructure Security', weight: 5 },

        { questionId: 'CAIQ_BCR_01', text: 'Is there a business continuity plan?', type: 'Yes/No', isRequired: true, category: 'Business Continuity', weight: 5 },
        { questionId: 'CAIQ_BCR_02', text: 'Are backups stored in geographically separate locations?', type: 'Yes/No', isRequired: true, category: 'Business Continuity', weight: 5 },
        { questionId: 'CAIQ_BCR_03', text: 'Is there a documented RTO and RPO?', type: 'Yes/No', isRequired: true, category: 'Business Continuity', weight: 4 }
    ],
    categories: [
        { name: 'Audit & Assurance', order: 1, description: 'Independent audits and compliance' },
        { name: 'Data Security', order: 2, description: 'Data protection and isolation' },
        { name: 'Identity & Access', order: 3, description: 'Identity and access management' },
        { name: 'Infrastructure Security', order: 4, description: 'Network and infrastructure protection' },
        { name: 'Business Continuity', order: 5, description: 'Resilience and recovery' }
    ]
};

const INHERENT_RISK = {
    title: 'Inherent Risk Assessment',
    description: 'Internal questionnaire to assess the inherent risk level of a vendor engagement.',
    type: 'Custom',
    usageType: 'Inherent',
    estimatedTime: 15,
    questions: [
        { questionId: 'IR_DS_01', text: 'Will this vendor have access to Personally Identifiable Information (PII)?', type: 'Yes/No', isRequired: true, category: 'Data Sensitivity', weight: 5, helpText: 'Names, addresses, SSN, email, phone numbers' },
        { questionId: 'IR_DS_02', text: 'Will this vendor process or store Protected Health Information (PHI)?', type: 'Yes/No', isRequired: true, category: 'Data Sensitivity', weight: 5 },
        { questionId: 'IR_DS_03', text: 'Will this vendor have access to payment card data (PCI)?', type: 'Yes/No', isRequired: true, category: 'Data Sensitivity', weight: 5 },
        { questionId: 'IR_DS_04', text: 'Will this vendor have access to financial or banking data?', type: 'Yes/No', isRequired: true, category: 'Data Sensitivity', weight: 5 },
        { questionId: 'IR_DS_05', text: 'How many records will the vendor access?', type: 'Single-Select', options: [{ label: '< 1,000', value: 'low', score: 1 }, { label: '1,000 - 100,000', value: 'medium', score: 3 }, { label: '100,000 - 1M', value: 'high', score: 7 }, { label: '> 1M', value: 'critical', score: 10 }], isRequired: true, category: 'Data Sensitivity', weight: 4 },

        { questionId: 'IR_CR_01', text: 'Is this vendor critical to business operations?', type: 'Yes/No', isRequired: true, category: 'Criticality', weight: 5, helpText: 'Would failure cause significant business disruption?' },
        { questionId: 'IR_CR_02', text: 'Is there an alternative vendor available?', type: 'Yes/No', isRequired: true, category: 'Criticality', weight: 3 },
        { questionId: 'IR_CR_03', text: 'What is the maximum tolerable downtime for this service?', type: 'Single-Select', options: [{ label: '< 1 hour', value: 'critical', score: 10 }, { label: '1-4 hours', value: 'high', score: 7 }, { label: '4-24 hours', value: 'medium', score: 3 }, { label: '> 24 hours', value: 'low', score: 1 }], isRequired: true, category: 'Criticality', weight: 4 },

        { questionId: 'IR_AC_01', text: 'Will this vendor have access to internal production systems?', type: 'Yes/No', isRequired: true, category: 'Access Level', weight: 5 },
        { questionId: 'IR_AC_02', text: 'Will this vendor have access to intellectual property?', type: 'Yes/No', isRequired: true, category: 'Access Level', weight: 5 },
        { questionId: 'IR_AC_03', text: 'Will this vendor have physical access to facilities?', type: 'Yes/No', isRequired: true, category: 'Access Level', weight: 3 },
        { questionId: 'IR_AC_04', text: 'What level of system access will be provided?', type: 'Single-Select', options: [{ label: 'No access', value: 'none', score: 0 }, { label: 'Read-only', value: 'read', score: 2 }, { label: 'Read/Write', value: 'write', score: 5 }, { label: 'Admin/Root', value: 'admin', score: 10 }], isRequired: true, category: 'Access Level', weight: 5 },

        { questionId: 'IR_FI_01', text: 'What is the estimated annual spend with this vendor?', type: 'Single-Select', options: [{ label: '< $10,000', value: 'low', score: 1 }, { label: '$10,000 - $100,000', value: 'medium', score: 3 }, { label: '$100,000 - $1M', value: 'high', score: 7 }, { label: '> $1M', value: 'critical', score: 10 }], isRequired: true, category: 'Financial', weight: 3 },

        { questionId: 'IR_REG_01', text: 'Is this vendor subject to regulatory requirements?', type: 'Multiple-Select', options: [{ label: 'HIPAA', value: 'hipaa' }, { label: 'PCI DSS', value: 'pci' }, { label: 'SOX', value: 'sox' }, { label: 'GDPR', value: 'gdpr' }, { label: 'CCPA', value: 'ccpa' }, { label: 'None', value: 'none' }], isRequired: true, category: 'Regulatory', weight: 4 },
        { questionId: 'IR_REG_02', text: 'Where is the vendor headquartered?', type: 'Single-Select', options: [{ label: 'United States', value: 'us' }, { label: 'European Union', value: 'eu' }, { label: 'UK', value: 'uk' }, { label: 'Canada', value: 'ca' }, { label: 'Other', value: 'other' }], isRequired: true, category: 'Regulatory', weight: 2 }
    ],
    categories: [
        { name: 'Data Sensitivity', order: 1, description: 'Type and volume of data accessed' },
        { name: 'Criticality', order: 2, description: 'Business impact and dependency' },
        { name: 'Access Level', order: 3, description: 'System and facility access' },
        { name: 'Financial', order: 4, description: 'Contract value and spend' },
        { name: 'Regulatory', order: 5, description: 'Compliance requirements' }
    ]
};

const OFFBOARD_ASSESSMENT = {
    title: 'Offboard Assessment',
    description: 'Offboarding questionnaire for vendors being terminated. Collects exit information and compliance verification.',
    type: 'Offboard',
    usageType: 'Offboard',
    estimatedTime: 30,
    questions: [
        { questionId: 'OF_01', text: 'Have all access badges and keys been returned?', type: 'Yes/No', isRequired: true, category: 'Access Revocation', weight: 5 },
        { questionId: 'OF_02', text: 'Has all company data been securely deleted or returned?', type: 'Yes/No', isRequired: true, category: 'Data Handling', weight: 5 },
        { questionId: 'OF_03', text: 'Have all active user accounts been disabled?', type: 'Yes/No', isRequired: true, category: 'Access Revocation', weight: 5 },
        { questionId: 'OF_04', text: 'Are there any outstanding financial obligations?', type: 'Yes/No', isRequired: true, category: 'Financial', weight: 4 },
        { questionId: 'OF_05', text: 'Has the final invoice been processed?', type: 'Yes/No', isRequired: true, category: 'Financial', weight: 4 },
        { questionId: 'OF_06', text: 'Confirm destruction of physical documents securely.', type: 'Yes/No', isRequired: true, category: 'Data Handling', weight: 5 },
        { questionId: 'OF_07', text: 'Have all leased assets been returned?', type: 'Yes/No', isRequired: false, category: 'Asset Return', weight: 3 },
        { questionId: 'OF_08', text: 'Have internal stakeholders been notified?', type: 'Yes/No', isRequired: true, category: 'Communication', weight: 4 },
        { questionId: 'OF_09', text: 'Any pending legal disputes?', type: 'Yes/No', isRequired: true, category: 'Legal', weight: 5 },
        { questionId: 'OF_10', text: 'Overall feedback on vendor performance (Optional)', type: 'Text', isRequired: false, category: 'Feedback', weight: 0 }
    ],
    categories: [
        { name: 'Access Revocation', order: 1, description: 'Ensuring all access is revoked' },
        { name: 'Data Handling', order: 2, description: 'Secure deletion or return of data' },
        { name: 'Financial', order: 3, description: 'Final payments and obligations' },
        { name: 'Asset Return', order: 4, description: 'Return of physical assets' },
        { name: 'Communication', order: 5, description: 'Internal and external notifications' },
        { name: 'Legal', order: 6, description: 'Contractual and legal closure' },
        { name: 'Feedback', order: 7, description: 'Performance review' }
    ]
};

module.exports = {
    'sig-lite': SIG_LITE,
    'sig-core': SIG_CORE,
    'iso-27001': ISO_27001,
    'caiq-lite': CAIQ_LITE,
    'inherent-risk': INHERENT_RISK,
    'offboard': OFFBOARD_ASSESSMENT
};
