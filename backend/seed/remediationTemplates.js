/**
 * Seed 7 default remediation templates and default SLA config.
 * Usage: node seed/remediationTemplates.js <tenantSlug>
 */
require('dotenv').config();

const DEFAULTS = [
    {
        name: 'Multi-Factor Authentication Implementation',
        description: 'Enable MFA across all user accounts',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Enable MFA in IdP', description: 'Enable MFA for all user accounts in the identity provider', estimatedEffort: '2 hours' },
            { stepNumber: 2, title: 'Configure authenticator app', description: 'Roll out authenticator apps to users', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Test login flows', description: 'Verify MFA is enforced on all login paths', estimatedEffort: '4 hours' },
            { stepNumber: 4, title: 'Document process', description: 'Publish user documentation and support runbook', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'MFA settings screen showing enforcement enabled', examples: ['IdP admin console'] },
            { type: 'document', description: 'User documentation and rollout memo' }
        ]
    },
    {
        name: 'TLS 1.2+ Configuration',
        description: 'Disable deprecated TLS versions across services',
        riskLevels: ['Critical', 'High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Audit current TLS config', description: 'Scan all public endpoints', estimatedEffort: '4 hours' },
            { stepNumber: 2, title: 'Update server config', description: 'Disable TLS 1.0/1.1 and weak ciphers', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Verify via SSL Labs', description: 'Achieve A rating on SSL Labs test', estimatedEffort: '1 hour' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'SSL Labs report' },
            { type: 'config_file', description: 'Updated server config snippet' }
        ]
    },
    {
        name: 'Data Encryption at Rest',
        description: 'Encrypt sensitive data in storage',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Identify sensitive data', description: 'Classify data stores', estimatedEffort: '1 day' },
            { stepNumber: 2, title: 'Select encryption method', description: 'Choose KMS or DB-native encryption', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Implement encryption', description: 'Enable encryption on all relevant stores', estimatedEffort: '2 days' },
            { stepNumber: 4, title: 'Test decryption', description: 'Verify data remains readable and performant', estimatedEffort: '4 hours' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'Encryption config screen' },
            { type: 'document', description: 'Encryption standards document' }
        ]
    },
    {
        name: 'Regular Security Patching',
        description: 'Establish patch management cadence',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Create patch schedule', description: 'Define SLAs per severity', estimatedEffort: '4 hours' },
            { stepNumber: 2, title: 'Implement patches', description: 'Apply outstanding critical patches', estimatedEffort: '2 days' },
            { stepNumber: 3, title: 'Verify installation', description: 'Confirm via vulnerability scan', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Document exceptions', description: 'List any systems with deferred patching and why', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'log', description: 'Patch installation log' },
            { type: 'document', description: 'Scan results confirming patches applied' }
        ]
    },
    {
        name: 'Access Control Review',
        description: 'Periodic review of user access',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Export user list', description: 'Pull user+role list from IAM', estimatedEffort: '1 hour' },
            { stepNumber: 2, title: 'Review access rights', description: 'Compare against role matrix', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Remove inactive users', description: 'Disable or delete', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Update policies', description: 'Reflect review outcomes in access policy', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'document', description: 'Updated user list' },
            { type: 'screenshot', description: 'Policy update evidence' }
        ]
    },
    {
        name: 'Incident Response Plan',
        description: 'Document and test IR process',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Create response team', description: 'Assign roles', estimatedEffort: '2 hours' },
            { stepNumber: 2, title: 'Define escalation paths', description: 'Document who to call when', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Document procedures', description: 'Write runbooks per incident type', estimatedEffort: '2 days' },
            { stepNumber: 4, title: 'Conduct drill', description: 'Tabletop exercise', estimatedEffort: '1 day' }
        ],
        requiredEvidence: [
            { type: 'document', description: 'IR plan document' },
            { type: 'document', description: 'Drill attendance and findings report' }
        ]
    },
    {
        name: 'Data Backup Testing',
        description: 'Verify backups are restorable',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Schedule backup test', description: 'Pick representative data set', estimatedEffort: '1 hour' },
            { stepNumber: 2, title: 'Perform restoration', description: 'Restore to isolated environment', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Verify data integrity', description: 'Validate restored data', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Document results', description: 'Capture test report', estimatedEffort: '1 hour' }
        ],
        requiredEvidence: [
            { type: 'log', description: 'Restoration log' },
            { type: 'document', description: 'Test report' }
        ]
    }
];

async function seed(tenantSlug) {
    const { getMasterConnection } = require('../config/masterDb');
    const { getTenantConnection } = require('../config/dbManager');
    const MasterTenantSchema = require('../src/modules/admin/models/MasterTenant');

    const masterConn = await getMasterConnection();
    const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);
    const tenant = await MasterTenant.findOne({ slug: tenantSlug });
    if (!tenant) throw new Error(`Tenant not found with slug: ${tenantSlug}`);

    const db = await getTenantConnection(tenant.databaseName);
    const RemediationTemplate = require('../src/modules/risks/models/RemediationTemplate')(db);
    const TenantConfig = require('../src/modules/shared/models/TenantConfig')(db);
    const User = require('../src/modules/access_control/models/User')(db);

    const admin = await User.findOne({ role: 'Administrator' });
    if (!admin) throw new Error('No Administrator user found in tenant');

    // Templates
    for (const t of DEFAULTS) {
        const exists = await RemediationTemplate.findOne({ name: t.name });
        if (exists) { console.log(`skip ${t.name}`); continue; }
        const templateId = await RemediationTemplate.generateTemplateId();
        await RemediationTemplate.create({ ...t, templateId, createdBy: admin._id, isActive: true });
        console.log(`created ${t.name}`);
    }

    // SLA
    let cfg = await TenantConfig.findOne();
    if (!cfg) cfg = new TenantConfig({ tenantId: tenantSlug });
    if (!cfg.remediationSLA || !cfg.remediationSLA.critical) {
        const SlaConfigService = require('../src/modules/risks/services/slaConfig.service');
        cfg.remediationSLA = SlaConfigService.DEFAULT_SLA;
        await cfg.save();
        console.log('default SLA config seeded');
    }

    console.log('done');
    process.exit(0);
}

const tenantSlug = process.argv[2];
if (!tenantSlug) { console.error('Usage: node seed/remediationTemplates.js <tenantSlug>'); process.exit(1); }
seed(tenantSlug).catch(err => { console.error(err); process.exit(1); });
