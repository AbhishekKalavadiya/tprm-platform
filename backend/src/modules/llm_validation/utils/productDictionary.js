/**
 * =============================================================================
 * Product / Trademark Dictionary (LLM Validation Module)
 * =============================================================================
 *
 * Maps well-known product and trademark names to their parent companies.
 * Used by the NER detector to mask product names that would otherwise leak
 * the identity of the vendor (e.g. "Oracle Database" → reveals Oracle).
 *
 * Sorted longest-first so that longer/more-specific names are matched before
 * their shorter sub-strings (e.g. "Oracle E-Business Suite" before "Oracle").
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

// =============================================================================
// Raw dictionary — { product, parent }
// =============================================================================

const PRODUCT_TRADEMARKS = [
    // -------------------------------------------------------------------------
    // Oracle
    // -------------------------------------------------------------------------
    { product: 'Oracle Database',           parent: 'Oracle' },
    { product: 'Oracle Fusion Middleware',  parent: 'Oracle' },
    { product: 'Oracle E-Business Suite',   parent: 'Oracle' },
    { product: 'Oracle Exadata',            parent: 'Oracle' },
    { product: 'Oracle RAC',                parent: 'Oracle' },
    { product: 'Oracle WebLogic',           parent: 'Oracle' },
    { product: 'Oracle GoldenGate',         parent: 'Oracle' },
    { product: 'Exadata',                   parent: 'Oracle' },
    { product: 'WebLogic',                  parent: 'Oracle' },
    { product: 'GoldenGate',               parent: 'Oracle' },
    { product: 'PeopleSoft',                parent: 'Oracle' },
    { product: 'JD Edwards',                parent: 'Oracle' },
    { product: 'Siebel',                    parent: 'Oracle' },
    { product: 'NetSuite',                  parent: 'Oracle' },
    { product: 'MySQL',                     parent: 'Oracle' },
    { product: 'Java SE',                   parent: 'Oracle' },
    { product: 'Java EE',                   parent: 'Oracle' },
    { product: 'VirtualBox',                parent: 'Oracle' },
    { product: 'GraalVM',                   parent: 'Oracle' },

    // -------------------------------------------------------------------------
    // AWS / Amazon
    // -------------------------------------------------------------------------
    { product: 'Amazon S3',          parent: 'AWS' },
    { product: 'Amazon EC2',         parent: 'AWS' },
    { product: 'Amazon RDS',         parent: 'AWS' },
    { product: 'Amazon Lambda',      parent: 'AWS' },
    { product: 'Amazon ECS',         parent: 'AWS' },
    { product: 'Amazon EKS',         parent: 'AWS' },
    { product: 'Amazon CloudFront',  parent: 'AWS' },
    { product: 'Amazon DynamoDB',    parent: 'AWS' },
    { product: 'Amazon Redshift',    parent: 'AWS' },
    { product: 'Amazon Aurora',      parent: 'AWS' },
    { product: 'Amazon SQS',         parent: 'AWS' },
    { product: 'Amazon SNS',         parent: 'AWS' },
    { product: 'Amazon CloudWatch',  parent: 'AWS' },
    { product: 'Amazon GuardDuty',   parent: 'AWS' },
    { product: 'AWS Lambda',         parent: 'AWS' },
    { product: 'AWS CloudTrail',     parent: 'AWS' },
    { product: 'AWS IAM',            parent: 'AWS' },
    { product: 'AWS KMS',            parent: 'AWS' },
    { product: 'AWS WAF',            parent: 'AWS' },
    { product: 'AWS Config',         parent: 'AWS' },
    { product: 'AWS Shield',         parent: 'AWS' },

    // -------------------------------------------------------------------------
    // Microsoft / Azure
    // -------------------------------------------------------------------------
    { product: 'Azure Active Directory', parent: 'Microsoft' },
    { product: 'Azure AD',               parent: 'Microsoft' },
    { product: 'Microsoft Entra',        parent: 'Microsoft' },
    { product: 'Azure DevOps',           parent: 'Microsoft' },
    { product: 'Azure Sentinel',         parent: 'Microsoft' },
    { product: 'Azure Key Vault',        parent: 'Microsoft' },
    { product: 'Microsoft Defender',     parent: 'Microsoft' },
    { product: 'Microsoft Intune',       parent: 'Microsoft' },
    { product: 'Microsoft 365',          parent: 'Microsoft' },
    { product: 'Office 365',             parent: 'Microsoft' },
    { product: 'SQL Server',             parent: 'Microsoft' },
    { product: 'Power BI',               parent: 'Microsoft' },
    { product: 'SharePoint',             parent: 'Microsoft' },
    { product: 'OneDrive',               parent: 'Microsoft' },
    { product: 'Microsoft Teams',         parent: 'Microsoft' },
    { product: 'Dynamics 365',           parent: 'Microsoft' },
    { product: 'Windows Server',         parent: 'Microsoft' },
    { product: 'Active Directory',       parent: 'Microsoft' },
    { product: 'BitLocker',              parent: 'Microsoft' },

    // -------------------------------------------------------------------------
    // Google Cloud
    // -------------------------------------------------------------------------
    { product: 'BigQuery',                 parent: 'Google' },
    { product: 'Google Kubernetes Engine', parent: 'Google' },
    { product: 'Cloud Spanner',            parent: 'Google' },
    { product: 'Cloud Functions',          parent: 'Google' },
    { product: 'Cloud Run',                parent: 'Google' },
    { product: 'Google Workspace',         parent: 'Google' },
    { product: 'Google Chronicle',          parent: 'Google' },
    { product: 'Anthos',                   parent: 'Google' },
    { product: 'Firebase',                 parent: 'Google' },
    { product: 'reCAPTCHA',               parent: 'Google' },

    // -------------------------------------------------------------------------
    // IBM
    // -------------------------------------------------------------------------
    { product: 'IBM Db2',       parent: 'IBM' },
    { product: 'IBM MQ',        parent: 'IBM' },
    { product: 'IBM WebSphere', parent: 'IBM' },
    { product: 'IBM Maximo',    parent: 'IBM' },
    { product: 'IBM QRadar',    parent: 'IBM' },

    // -------------------------------------------------------------------------
    // Salesforce
    // -------------------------------------------------------------------------
    { product: 'Salesforce CRM', parent: 'Salesforce' },
    { product: 'Heroku',         parent: 'Salesforce' },
    { product: 'MuleSoft',       parent: 'Salesforce' },
    { product: 'Tableau',        parent: 'Salesforce' },
    // Note: standalone "Slack" omitted — too common as English noun; CLOUD_PROVIDERS covers "Salesforce"

    // -------------------------------------------------------------------------
    // ServiceNow
    // -------------------------------------------------------------------------
    { product: 'ServiceNow ITSM', parent: 'ServiceNow' },
    { product: 'ServiceNow ITOM', parent: 'ServiceNow' },
    { product: 'ServiceNow GRC',  parent: 'ServiceNow' },

    // -------------------------------------------------------------------------
    // Security products
    // -------------------------------------------------------------------------
    { product: 'CrowdStrike Falcon',  parent: 'CrowdStrike' },
    { product: 'CrowdStrike',         parent: 'CrowdStrike' },
    { product: 'SentinelOne',         parent: 'SentinelOne' },
    { product: 'Palo Alto Networks',  parent: 'Palo Alto Networks' },
    { product: 'Prisma Cloud',        parent: 'Palo Alto Networks' },
    { product: 'Cortex XDR',          parent: 'Palo Alto Networks' },
    { product: 'Zscaler',             parent: 'Zscaler' },
    { product: 'Fortinet',            parent: 'Fortinet' },
    { product: 'FortiGate',           parent: 'Fortinet' },
    { product: 'Qualys',              parent: 'Qualys' },
    { product: 'Tenable',             parent: 'Tenable' },
    { product: 'Nessus',              parent: 'Tenable' },
    { product: 'Rapid7',              parent: 'Rapid7' },
    { product: 'HashiCorp Vault',     parent: 'HashiCorp' },
    { product: 'Terraform',           parent: 'HashiCorp' },
    { product: 'Venafi',              parent: 'Venafi' },
    { product: 'CyberArk',            parent: 'CyberArk' },
    { product: 'BeyondTrust',         parent: 'BeyondTrust' },
    { product: 'Thales',              parent: 'Thales' },

    // -------------------------------------------------------------------------
    // Monitoring / DevOps
    // -------------------------------------------------------------------------
    { product: 'Datadog APM',       parent: 'Datadog' },
    { product: 'Splunk Enterprise', parent: 'Splunk' },
    { product: 'Splunk SIEM',       parent: 'Splunk' },
    { product: 'New Relic',         parent: 'New Relic' },
    { product: 'PagerDuty',         parent: 'PagerDuty' },
    { product: 'Jira',              parent: 'Atlassian' },
    { product: 'Confluence',        parent: 'Atlassian' },
    { product: 'Bitbucket',         parent: 'Atlassian' },
    { product: 'GitHub',            parent: 'Microsoft' },
    { product: 'GitLab',            parent: 'GitLab' },
    { product: 'Jenkins',           parent: 'Jenkins' },
    { product: 'CircleCI',          parent: 'CircleCI' },

    // -------------------------------------------------------------------------
    // Data / Storage
    // -------------------------------------------------------------------------
    { product: 'Snowflake',       parent: 'Snowflake' },
    { product: 'Databricks',      parent: 'Databricks' },
    { product: 'MongoDB Atlas',   parent: 'MongoDB' },
    { product: 'Elasticsearch',   parent: 'Elastic' },
    { product: 'Redis Enterprise',parent: 'Redis' },
    { product: 'Confluent',       parent: 'Confluent' },
    { product: 'Apache Kafka',    parent: 'Apache' },
];

// =============================================================================
// Sorted export — longest product name first to prevent sub-string shadowing
// =============================================================================

const SORTED_PRODUCTS = [...PRODUCT_TRADEMARKS].sort(
    (a, b) => b.product.length - a.product.length
);

module.exports = { SORTED_PRODUCTS };
