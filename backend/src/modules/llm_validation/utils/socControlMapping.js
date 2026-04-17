/**
 * =============================================================================
 * SOC Control-to-Question Mapping (LLM Validation Module)
 * =============================================================================
 *
 * Maps questionnaire question categories to relevant SOC Trust Services
 * Criteria control families. Used to boost BM25 retrieval scores for
 * chunks from matching SOC sections.
 *
 * Also provides a keyword-based fallback for questions with no category
 * or category "General".
 */

const CATEGORY_TO_CONTROLS = {
    'Access Control': ['CC6'],
    'Authentication': ['CC6'],
    'Encryption': ['CC6'],
    'Network Security': ['CC6', 'CC7'],
    'Monitoring': ['CC7'],
    'Incident Response': ['CC7'],
    'Change Management': ['CC8'],
    'Risk Assessment': ['CC3', 'CC9'],
    'Data Protection': ['CC6', 'P1'],
    'Privacy': ['P1'],
    'Availability': ['A1'],
    'Business Continuity': ['A1'],
    'Disaster Recovery': ['A1'],
    'Vendor Management': ['CC9'],
    'Physical Security': ['CC6'],
    'Human Resources': ['CC1'],
    'Governance': ['CC1', 'CC2'],
    'Compliance': ['CC2', 'CC3'],
    'Security Assessment': ['CC3', 'CC4'],
    'General': []
};

const CONTROL_TO_KEYWORDS = {
    'CC1': ['governance', 'organization', 'management', 'oversight', 'ethics', 'hr', 'human resources', 'personnel', 'board'],
    'CC2': ['communication', 'policy', 'awareness', 'reporting', 'internal communication', 'external communication'],
    'CC3': ['risk', 'assessment', 'objective', 'fraud', 'risk management', 'threat', 'vulnerability'],
    'CC4': ['monitoring activities', 'evaluate', 'deficiency', 'internal control'],
    'CC5': ['control activities', 'policies', 'procedures', 'technology controls'],
    'CC6': ['access', 'authentication', 'encrypt', 'logical', 'physical', 'credential', 'firewall', 'network', 'cryptographic', 'key management', 'MFA', 'SSO', 'IAM'],
    'CC7': ['monitoring', 'detection', 'incident', 'anomaly', 'alert', 'SIEM', 'logging', 'intrusion', 'IDS', 'IPS', 'forensic'],
    'CC8': ['change', 'deployment', 'development', 'infrastructure', 'maintenance', 'patch', 'SDLC', 'release', 'configuration'],
    'CC9': ['risk mitigation', 'vendor', 'remediation', 'recovery', 'third party', 'subservice', 'outsourcing'],
    'A1':  ['availability', 'backup', 'recovery', 'DR', 'BCP', 'SLA', 'uptime', 'disaster', 'failover', 'RPO', 'RTO', 'resilience'],
    'P1':  ['privacy', 'PII', 'consent', 'data subject', 'retention', 'disposal', 'personal data', 'GDPR', 'CCPA']
};

// Build a lowercase lookup for case-insensitive category matching
const _categoryLookup = {};
for (const key of Object.keys(CATEGORY_TO_CONTROLS)) {
    _categoryLookup[key.toLowerCase()] = CATEGORY_TO_CONTROLS[key];
}

/**
 * Get SOC control families for a question category.
 * Case-insensitive. Returns [] for unknown categories.
 *
 * @param {string|null} category
 * @returns {string[]} e.g. ['CC6'] or ['CC7', 'CC8']
 */
function getControlFamilies(category) {
    if (!category) return [];
    return _categoryLookup[category.toLowerCase()] || [];
}

/**
 * Infer relevant SOC control families from question text when category
 * is missing or "General". Scans text for domain keywords.
 *
 * @param {string} text - Question text (+ optionally answer text)
 * @returns {string[]} Deduped array of control family prefixes
 */
function inferControlsFromText(text) {
    if (!text) return [];
    const lower = text.toLowerCase();
    const matched = new Set();

    for (const [control, keywords] of Object.entries(CONTROL_TO_KEYWORDS)) {
        for (const kw of keywords) {
            if (lower.includes(kw.toLowerCase())) {
                matched.add(control);
                break;
            }
        }
    }

    return [...matched];
}

module.exports = {
    CATEGORY_TO_CONTROLS,
    CONTROL_TO_KEYWORDS,
    getControlFamilies,
    inferControlsFromText
};
