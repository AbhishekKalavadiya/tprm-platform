/**
 * =============================================================================
 * SOC-Specific Dictionaries (LLM Validation Module)
 * =============================================================================
 *
 * Curated word lists for SOC report sanitization.
 * These supplement regex and NER by catching domain-specific entities
 * that generic detectors miss.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

/**
 * Major audit / accounting firms that appear in SOC reports as auditors.
 * These should be masked as [AUDITOR] to prevent identifying the vendor's auditor.
 */
const AUDITOR_FIRMS = [
    // Big Four
    'Deloitte', 'Deloitte & Touche', 'Deloitte Touche Tohmatsu',
    'Ernst & Young', 'Ernst and Young', 'EY',
    'PricewaterhouseCoopers', 'PwC',
    'KPMG',
    // Large / mid-tier firms
    'BDO', 'BDO USA',
    'Grant Thornton',
    'RSM', 'RSM US',
    'Crowe', 'Crowe LLP', 'Crowe Horwath',
    'Baker Tilly',
    'CohnReznick',
    'Moss Adams',
    'Plante Moran',
    'Cherry Bekaert',
    'Wipfli',
    'Schellman', 'Schellman & Company',
    'A-LIGN',
    'Coalfire',
    'Prescient Assurance',
    'Tevora',
    'KirkpatrickPrice',
    'BARR Advisory',
    'Insight Assurance',
    'Armanino', 'Armanino LLP',
    'Aprio',
    'Forvis Mazars', 'Forvis',
    'WithumSmith+Brown', 'Withum'
];

/**
 * Common signatory / role titles that precede person names in SOC reports.
 * Used to improve person-name detection: "CEO John Smith" -> mask "John Smith".
 */
const SIGNATORY_TITLES = [
    'CEO', 'CTO', 'CFO', 'CIO', 'CISO', 'COO', 'CPO', 'CSO', 'CDO',
    'VP', 'SVP', 'EVP',
    'President', 'Vice President',
    'Director', 'Managing Director',
    'Partner', 'Senior Partner', 'Managing Partner',
    'Principal', 'Senior Principal',
    'Controller', 'Comptroller',
    'Secretary', 'Treasurer',
    'General Counsel',
    'Chief Executive Officer', 'Chief Technology Officer',
    'Chief Financial Officer', 'Chief Information Officer',
    'Chief Information Security Officer', 'Chief Operating Officer',
    'Chief Privacy Officer', 'Chief Security Officer',
    'Chief Data Officer', 'Chief Compliance Officer',
    'Head of Security', 'Head of Engineering', 'Head of Compliance',
    'Head of IT', 'Head of Operations', 'Head of Risk',
    'Information Security Manager', 'IT Security Manager',
    'Compliance Manager', 'Risk Manager', 'Audit Manager'
];

/**
 * Major cloud / infrastructure providers. In SOC reports the subject company's
 * infrastructure vendor names are often mentioned and should be masked.
 */
const CLOUD_PROVIDERS = [
    'Amazon Web Services', 'Amazon', 'AWS',
    'Microsoft Azure', 'Microsoft', 'Azure',
    'Google Cloud Platform', 'Google Cloud', 'Google', 'GCP',
    'Oracle Cloud Infrastructure', 'Oracle Cloud', 'Oracle', 'OCI',
    'IBM Cloud', 'IBM',
    'Alibaba Cloud',
    'DigitalOcean',
    'Rackspace',
    'Heroku',
    'Cloudflare',
    'Akamai',
    'Fastly',
    'Salesforce',
    'ServiceNow',
    'Workday',
    'Okta',
    'Auth0',
    'Datadog',
    'Splunk',
    'PagerDuty',
    'Twilio',
    'SendGrid',
    'Stripe',
    'Snowflake'
];

/**
 * SOC report section header patterns.
 * Used by blockSegmenter to identify section boundaries.
 */
const SOC_SECTION_PATTERNS = [
    /^Section\s+[IVXLCDM]+/i,
    /^(?:CC|A|PI|C|P)\d+(?:\.\d+)*/,                              // Control IDs: CC1.1, A1.2, PI1.1
    /^(?:Criteria|Control\s+Activity|Test(?:s)?\s+of)/i,
    /^(?:Description of|Management'?s?\s+Assertion)/i,
    /^(?:Independent\s+(?:Service\s+)?Auditor'?s?\s+Report)/i,
    /^(?:System\s+Description|Overview\s+of)/i,
    /^(?:Complementary\s+(?:User|Subservice)\s+Entity)/i,
    /^(?:Trust\s+Services?\s+Criteria|Applicable\s+Trust)/i,
    /^(?:Appendix|Exhibit|Attachment)\s+[A-Z0-9]/i
];

/**
 * Patterns that appear on SOC report title/signatory pages
 * and often surround person names or company names.
 */
const SIGNATORY_CONTEXT_PATTERNS = [
    /(?:Prepared\s+(?:by|for))\s+(.+?)(?:\n|,|\.|$)/gi,
    /(?:Signed|Approved)\s+(?:by)?\s*:?\s*(.+?)(?:\n|,|\.|$)/gi,
    /(?:Authorized\s+(?:by|representative))\s*:?\s*(.+?)(?:\n|,|\.|$)/gi,
    /(?:Respectfully\s+submitted)\s*,?\s*(.+?)(?:\n|$)/gi,
    /(?:Auditor|Examiner|Reviewer)\s*:?\s*(.+?)(?:\n|,|\.|$)/gi
];

module.exports = {
    AUDITOR_FIRMS,
    SIGNATORY_TITLES,
    CLOUD_PROVIDERS,
    SOC_SECTION_PATTERNS,
    SIGNATORY_CONTEXT_PATTERNS
};
