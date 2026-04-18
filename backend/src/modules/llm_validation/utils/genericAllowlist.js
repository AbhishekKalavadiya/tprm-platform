/**
 * =============================================================================
 * Generic Allowlist (LLM Validation Module)
 * =============================================================================
 *
 * Standard tech, protocol, compliance, and infrastructure terms that must
 * NEVER be masked by the dynamic product extractor (Pass D.5).
 *
 * These terms appear in every SOC report regardless of vendor.
 * Sorted into categories for maintainability.
 */

const GENERIC_ALLOWLIST = new Set([
    // -------------------------------------------------------------------------
    // Cryptographic algorithms & primitives
    // -------------------------------------------------------------------------
    'AES', 'RSA', 'SHA', 'HMAC', 'MD5', 'DES', 'ECC', 'DSA', 'ECDSA', 'ECDHE',
    'CBC', 'GCM', 'CTR', 'XTS', 'CCM', 'PBKDF2', 'HKDF', 'CHACHA20', 'POLY1305',
    'DH', 'DHE', 'ECDH', 'EdDSA', 'BLAKE2',

    // -------------------------------------------------------------------------
    // Security protocols & PKI
    // -------------------------------------------------------------------------
    'TLS', 'SSL', 'SSH', 'DTLS', 'PKI', 'CA', 'CRL', 'OCSP', 'X509', 'PEM',
    'DER', 'PKCS', 'CSR', 'HSM', 'TPM', 'KMS', 'KMIP', 'FIPS',

    // -------------------------------------------------------------------------
    // Network & transport protocols
    // -------------------------------------------------------------------------
    'HTTP', 'HTTPS', 'TCP', 'UDP', 'IP', 'IPv4', 'IPv6', 'DNS', 'DHCP', 'FTP',
    'SFTP', 'SCP', 'SMTP', 'IMAP', 'POP3', 'NTP', 'SNMP', 'BGP', 'OSPF',
    'VLAN', 'MPLS', 'NAT', 'ARP', 'ICMP', 'QUIC', 'NFS', 'SMB', 'CIFS',
    'PPTP', 'L2TP', 'IPSec', 'IPSEC', 'GRE', 'EIGRP',

    // -------------------------------------------------------------------------
    // API & messaging protocols
    // -------------------------------------------------------------------------
    'REST', 'SOAP', 'RPC', 'GRPC', 'AMQP', 'MQTT', 'STOMP',
    'URI', 'URL', 'API', 'SDK', 'CLI', 'IDE',

    // -------------------------------------------------------------------------
    // Compliance & regulatory frameworks
    // -------------------------------------------------------------------------
    'SOC', 'AICPA', 'ISO', 'NIST', 'PCI', 'DSS', 'GDPR', 'CCPA', 'HIPAA',
    'HITECH', 'FERPA', 'SOX', 'COBIT', 'COSO', 'ITIL', 'CMMC', 'FISMA',
    'CSA', 'STAR', 'ISAE', 'SSAE', 'TSC', 'TSP', 'ITAR', 'EAR',
    'GLBA', 'COPPA', 'PIPEDA', 'LGPD', 'PDPA', 'APPI',
    'CIS', 'SANS', 'CSF', 'SP',

    // -------------------------------------------------------------------------
    // FedRAMP & government
    // -------------------------------------------------------------------------
    'FedRAMP', 'FEDRAMP', 'DISA', 'STIG', 'RMF', 'ATO', 'IATO', 'POA',

    // -------------------------------------------------------------------------
    // Identity, auth & access control
    // -------------------------------------------------------------------------
    'SAML', 'OAuth', 'OAUTH', 'OIDC', 'LDAP', 'RADIUS', 'TACACS', 'MFA',
    'SSO', 'RBAC', 'ABAC', 'ACL', 'IAM', 'PAM', 'JIT', 'SCIM', 'JWT',
    'TOTP', 'HOTP', 'FIDO', 'U2F', 'PIV', 'CAC', 'OTP',

    // -------------------------------------------------------------------------
    // Data formats & query languages
    // -------------------------------------------------------------------------
    'SQL', 'NoSQL', 'NOSQL', 'JSON', 'XML', 'YAML', 'CSV', 'HTML', 'CSS',
    'PDF', 'BLOB', 'ETL', 'OLAP', 'OLTP', 'DDL', 'DML', 'ACID',

    // -------------------------------------------------------------------------
    // Infrastructure & compute
    // -------------------------------------------------------------------------
    'CPU', 'GPU', 'RAM', 'SSD', 'HDD', 'NAS', 'SAN', 'RAID', 'VM', 'OS',
    'LAN', 'WAN', 'VPN', 'DMZ', 'WAF', 'IDS', 'IPS', 'DLP', 'SIEM',
    'XDR', 'EDR', 'MDR', 'NDR', 'SOC', 'NOC', 'CDN', 'CI', 'CD',
    'CICD', 'DNS', 'BGP', 'ASN', 'DC', 'DR', 'HA', 'LB',

    // -------------------------------------------------------------------------
    // Vulnerability & threat intelligence
    // -------------------------------------------------------------------------
    'RFC', 'IEEE', 'ANSI', 'OWASP', 'CVE', 'CVSS', 'CWE', 'MITRE',
    'TTP', 'TTPs', 'IOC', 'IOA', 'APT', 'DDoS', 'DDOS', 'DOS',
    'XSS', 'CSRF', 'SSRF', 'SQLi', 'RCE', 'LFI', 'RFI',

    // -------------------------------------------------------------------------
    // Metrics, continuity & governance
    // -------------------------------------------------------------------------
    'SLA', 'SLO', 'SLI', 'RTO', 'RPO', 'BCP', 'BCM', 'MTTR', 'MTTD',
    'MTBF', 'KPI', 'KRI', 'GRC', 'ERM', 'BIA', 'PIA', 'DPIA',
    'QA', 'UAT', 'SIT', 'POC', 'MVP', 'EOL', 'EOS', 'GA', 'LTS', 'RTM',

    // -------------------------------------------------------------------------
    // SOC report structure terms (ALL-CAPS in reports)
    // -------------------------------------------------------------------------
    'CC1', 'CC2', 'CC3', 'CC4', 'CC5', 'CC6', 'CC7', 'CC8', 'CC9',
    'A1', 'P1', 'PI', 'C1',
    'CUEC', 'CUECs', 'ITGC', 'ITGCs',
    'CPA', 'CISA', 'CISSP', 'CISM', 'CRISC', 'CGEIT',

    // -------------------------------------------------------------------------
    // Common business & legal
    // -------------------------------------------------------------------------
    'CEO', 'CFO', 'CTO', 'CIO', 'CISO', 'CSO', 'COO', 'VP', 'SVP', 'EVP',
    'HR', 'IT', 'R&D', 'M&A', 'IP', 'NDA', 'MSA', 'SoW', 'SOW',
    'PO', 'RFP', 'RFI', 'RFQ', 'LOI', 'MOU', 'SPA',
    'LLC', 'INC', 'LTD', 'PLC', 'AG', 'SA', 'GmbH',
    'EIN', 'DUNS', 'SEC', 'PCAOB', 'FASB', 'GAAP', 'IFRS',
    'US', 'USA', 'UK', 'EU', 'EMEA', 'APAC', 'LATAM', 'NA',
    'USD', 'EUR', 'GBP', 'CAD', 'AUD',
    'AM', 'PM', 'EST', 'PST', 'CST', 'MST', 'UTC', 'GMT',
    'FY', 'YTD', 'QTD', 'YOY', 'MOM',
    'FAQ', 'TBD', 'NA', 'FYI', 'ASAP', 'ETA',

    // -------------------------------------------------------------------------
    // Software engineering
    // -------------------------------------------------------------------------
    'SDLC', 'SSDLC', 'DAST', 'SAST', 'SCA', 'IAST', 'RASP',
    'SCM', 'VCS', 'PR', 'MR', 'CR',
    'ORM', 'DAO', 'DTO', 'MVC', 'MVVM',
    'CQRS', 'DDD', 'TDD', 'BDD',
    'CRUD', 'HATEOAS',
    'SSR', 'CSR', 'SPA', 'PWA',
    'OOP', 'FP',
]);

/**
 * Context words that indicate a nearby term is a standard/generic concept,
 * not a product name. Used by the dynamic product extractor to exclude
 * terms that appear predominantly in technical-description context.
 */
const TECH_CONTEXT_WORDS = [
    'protocol', 'protocols',
    'standard', 'standards',
    'compliant', 'compliance',
    'algorithm', 'algorithms',
    'encryption via', 'encrypted using', 'encrypted with',
    'framework', 'frameworks',
    'specification', 'specifications',
    'cipher', 'ciphers',
    'suite', 'suites',
    'hash', 'hashing',
    'digest',
    'certificate', 'certificates',
    'header', 'headers',
    'method', 'methods',
    'format', 'formats',
    'encoding', 'encoded',
    'version',
    'defined in', 'defined by',
    'according to',
    'per RFC',
    'as per',
    'in accordance with',
    'based on',
    'complies with',
    'adheres to',
    'implements',
    'leveraging',
    'utilizing',
    'key exchange',
    'key length',
    'bit',
    'bits',
    'byte',
    'bytes',
];

module.exports = { GENERIC_ALLOWLIST, TECH_CONTEXT_WORDS };
