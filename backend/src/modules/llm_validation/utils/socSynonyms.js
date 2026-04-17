/**
 * =============================================================================
 * SOC Synonym Dictionary (LLM Validation Module)
 * =============================================================================
 *
 * Domain-specific synonym mappings for BM25 query expansion.
 * When a question mentions "encryption", the retrieval query is expanded
 * to also search for "cryptographic", "AES-256", "TLS", etc.
 *
 * Operates on already-sanitized text. Contains only generic compliance
 * terms — nothing that could re-identify a vendor.
 */

const SOC_SYNONYMS = {
    'encryption': [
        'cryptographic', 'cryptography', 'AES', 'AES-256', 'AES-128',
        'TLS', 'SSL', 'data-at-rest', 'data-in-transit', 'cipher',
        'key management', 'KMS', 'FIPS 140', 'encrypted', 'encrypt',
        'public key', 'PKI', 'certificate'
    ],
    'access control': [
        'authentication', 'authorization', 'RBAC', 'role-based',
        'least privilege', 'MFA', 'multi-factor', 'two-factor',
        'SSO', 'single sign-on', 'identity management', 'IAM',
        'privileged access', 'PAM', 'logical access', 'access review',
        'user provisioning', 'deprovisioning'
    ],
    'incident response': [
        'incident management', 'security incident', 'breach notification',
        'incident handling', 'escalation', 'forensic', 'triage',
        'SIEM', 'alerting', 'security event', 'incident plan',
        'breach response', 'containment', 'eradication'
    ],
    'change management': [
        'change control', 'change advisory', 'CAB', 'release management',
        'deployment', 'SDLC', 'code review', 'version control',
        'configuration management', 'patch management', 'patching',
        'software development', 'CI/CD', 'pipeline'
    ],
    'monitoring': [
        'logging', 'log management', 'audit trail', 'audit log',
        'SIEM', 'surveillance', 'alerting', 'detection',
        'intrusion detection', 'IDS', 'IPS', 'SOC monitoring',
        'continuous monitoring', 'real-time', 'observability'
    ],
    'availability': [
        'uptime', 'SLA', 'service level', 'redundancy', 'failover',
        'disaster recovery', 'DR', 'BCP', 'business continuity',
        'high availability', 'HA', 'backup', 'recovery point',
        'RPO', 'RTO', 'resilience', 'fault tolerance'
    ],
    'data protection': [
        'data classification', 'data handling', 'DLP',
        'data loss prevention', 'data retention', 'data disposal',
        'data masking', 'anonymization', 'pseudonymization',
        'privacy', 'PII', 'PHI', 'sensitive data', 'data lifecycle'
    ],
    'vendor management': [
        'third party', 'third-party', 'subservice organization',
        'supply chain', 'outsourcing', 'vendor risk',
        'subprocessor', 'fourth party', 'vendor assessment',
        'due diligence', 'SLA', 'contract'
    ],
    'physical security': [
        'data center', 'datacenter', 'facility', 'physical access',
        'badge', 'biometric', 'CCTV', 'surveillance',
        'environmental controls', 'fire suppression', 'visitor',
        'secure area', 'server room'
    ],
    'risk assessment': [
        'risk management', 'risk register', 'risk appetite',
        'risk tolerance', 'threat assessment', 'vulnerability assessment',
        'penetration testing', 'pen test', 'vulnerability scan',
        'risk analysis', 'threat modeling', 'risk treatment'
    ],
    'network security': [
        'firewall', 'network segmentation', 'VLAN', 'VPN',
        'DMZ', 'WAF', 'web application firewall', 'IDS', 'IPS',
        'network monitoring', 'DDoS', 'zero trust',
        'perimeter', 'network access', 'segmentation'
    ],
    'human resources': [
        'background check', 'security awareness', 'training',
        'onboarding', 'offboarding', 'termination',
        'acceptable use', 'code of conduct', 'NDA',
        'security training', 'awareness program'
    ],
    'compliance': [
        'regulatory', 'audit', 'certification', 'attestation',
        'SOC 2', 'ISO 27001', 'PCI DSS', 'HIPAA', 'GDPR',
        'CCPA', 'FedRAMP', 'compliance program', 'governance'
    ]
};

/**
 * Expand a search query by appending synonyms for any matching domain terms.
 *
 * @param {string} query - Original search query (question + answer text)
 * @param {object} [options] - { enabled: boolean }
 * @returns {string} Expanded query string
 */
function expandQueryWithSynonyms(query, options = {}) {
    const enabled = options.enabled !== undefined
        ? options.enabled
        : (process.env.LLM_VALIDATION_SYNONYM_EXPANSION !== 'false');

    if (!enabled || !query) return query;

    const lowerQuery = query.toLowerCase();
    const queryWords = lowerQuery.split(/\s+/);
    const additions = new Set();

    for (const [term, synonyms] of Object.entries(SOC_SYNONYMS)) {
        // Match if: query contains the term, OR any query word shares a root with the term,
        // OR a longer synonym (>=6 chars) appears as a whole word in the query
        // (reverse lookup — e.g. "cryptographic" triggers "encryption" synonyms)
        const termMatches = lowerQuery.includes(term) ||
            queryWords.some(w => w.length >= 4 && (term.includes(w) || w.includes(term.split(' ')[0]))) ||
            synonyms.some(syn => syn.length >= 6 && queryWords.some(w => w === syn.toLowerCase()));
        if (termMatches) {
            for (const syn of synonyms) {
                if (!lowerQuery.includes(syn.toLowerCase())) {
                    additions.add(syn);
                }
            }
        }
    }

    if (additions.size === 0) return query;
    return query + ' ' + [...additions].join(' ');
}

module.exports = { SOC_SYNONYMS, expandQueryWithSynonyms };
