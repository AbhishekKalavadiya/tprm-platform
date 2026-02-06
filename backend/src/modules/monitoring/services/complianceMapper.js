/**
 * Compliance Mapper Service
 * Maps technical security findings to Compliance Framework Controls (NIST, ISO, SOC2).
 */

const CONTROL_MAPPINGS = {
    // Encryption / SSL
    'SSL_EXPIRED': ['NIST-800-53:SC-8', 'ISO-27001:A.10.1', 'SOC2:CC6.1'],
    'SSL_WEAK': ['NIST-800-53:SC-8', 'ISO-27001:A.14.1', 'SOC2:CC6.1'],
    'HSTS_MISSING': ['NIST-800-53:SC-8', 'ISO-27001:A.14.1'],

    // Headers / Config
    'MISSING_CSP': ['NIST-800-53:SA-8', 'ISO-27001:A.14.2'],
    'MISSING_XFRAME': ['NIST-800-53:SI-10', 'OWASP:A6'],

    // Malware / Threat Intel
    'MALWARE_HOSTING': ['NIST-800-53:SI-3', 'ISO-27001:A.12.2', 'SOC2:CC7.1'],
    'PHISHING_DOMAIN': ['NIST-800-53:SI-3', 'ISO-27001:A.12.2'],

    // Leaks
    'DATA_LEAK': ['NIST-800-53:PE-3', 'ISO-27001:A.8.2', 'SOC2:CC6.1'],

    // Supply Chain
    'SUPPLY_CHAIN_RISK': ['NIST-800-53:SA-12', 'ISO-27001:A.15.1'],
};

// Heuristic keyword mapping if exact ID not found
const KEYWORD_MAPPINGS = [
    { keywords: ['ssl', 'tls', 'certificate', 'https'], controls: ['NIST-800-53:SC-8'] },
    { keywords: ['malware', 'virus', 'trojan'], controls: ['NIST-800-53:SI-3'] },
    { keywords: ['leak', 'password', 'credential', 'breach'], controls: ['NIST-800-53:IA-2'] },
    { keywords: ['aws', 'cloud', 'azure'], controls: ['NIST-800-53:SA-9'] }, // External Services
    { keywords: ['analytics', 'tracking'], controls: ['NIST-800-53:SA-9'] }
];

const mapFinding = (finding) => {
    const mappings = new Set();
    const textToScan = `${finding.type} ${finding.title} ${finding.description}`.toUpperCase();

    // 1. Exact Type Mapping (if we standardize types)
    if (CONTROL_MAPPINGS[finding.type]) {
        CONTROL_MAPPINGS[finding.type].forEach(c => mappings.add(c));
    }

    // 2. Heuristic Keyword Mapping
    KEYWORD_MAPPINGS.forEach(rule => {
        if (rule.keywords.some(k => textToScan.includes(k.toUpperCase()))) {
            rule.controls.forEach(c => mappings.add(c));
        }
    });

    if (mappings.size === 0) {
        mappings.add('NIST-800-53:SA-1'); // General System and Services Acquisition
    }

    return Array.from(mappings);
};

module.exports = {
    mapFinding
};
