# Dynamic Product Extraction (Pass D.5)

## Goal

Automatically detect and mask product/service names in SOC reports without relying solely on the static product dictionary. Catches vendor-specific product names (e.g., "EC2", "CloudFront", "DynamoDB") that survive the existing Passes A-D, preventing the LLM from inferring the vendor's identity from product names.

## Problem

The static `productDictionary.js` covers ~180 known products but:
- Cannot anticipate every vendor's proprietary product names
- Misses standalone short names (e.g., "EC2" without "Amazon" prefix)
- Doesn't handle products from smaller/niche vendors at all

Even with "AWS" masked, product names like "EC2", "S3", "Lambda" reveal the vendor identity to the LLM.

## Architecture

### Pipeline Position

Runs as **Pass D.5** — between Pass D (span merge + masking) and Pass E (verification sweep + confidence scoring).

**Why post-mask:** By this point, vendor names, emails, URLs, known products, and other PII are already masked. Anything capitalized/acronym-like that's still visible and appearing repeatedly is very likely an unmasked product. This gives much cleaner signal with fewer false positives than scanning raw text.

### Data Flow

```
Passes A-D complete → reassembled text (vendor/PII already masked)
    ↓
Pass D.5: dynamicProductExtractor.extract(maskedText)
    → scan for product-like patterns (PascalCase, ALL-CAPS, context-adjacent)
    → filter out generic allowlist terms
    → filter to 3+ document frequency
    → filter out standard-tech-context matches
    → return list of { term, positions[], count }
    ↓
Apply masking: replace each term with [PRODUCT_N]
    ↓
Pass E: verification sweep + confidence scoring (unchanged)
```

## Detection Heuristics

Four pattern types identify product candidates in the masked text:

### 1. PascalCase / CamelCase Names
Multi-word names with internal capitalization: "CloudFront", "DynamoDB", "GuardDuty", "WebLogic", "BigQuery".

Pattern: `/\b[A-Z][a-z]+(?:[A-Z][a-z0-9]*)+\b/g`

### 2. ALL-CAPS Acronyms (2-6 chars)
Short uppercase strings: "EC2", "RDS", "EKS", "SQS", "SNS", "VPC", "IAM", "KMS".

Pattern: `/\b[A-Z][A-Z0-9]{1,5}\b/g`

### 3. Capitalized Terms Near Infrastructure Context
Capitalized words or phrases within 200 characters of infrastructure context words. Context words: "instance", "instances", "service", "services", "deployed", "hosted", "infrastructure", "cluster", "bucket", "environment", "platform", "solution", "powered by", "integrated with", "running on", "managed by", "provisioned".

### 4. Trademark / Version Indicators
Terms followed by version numbers or trademark symbols.

Pattern: `/\b[A-Z][A-Za-z0-9]*(?:\s+v?\d+(?:\.\d+)*|\s*[™®©])\b/g`

## Filtering (False Positive Prevention)

Three layers prevent masking standard tech/compliance terms:

### Layer 1: Generic Allowlist (~100-150 terms)

A comprehensive static list of terms that must NEVER be masked. Categories:

- **Cryptographic**: AES, RSA, SHA, HMAC, MD5, DES, ECC, DSA, ECDSA, ECDHE, CBC, GCM, CTR, XTS, PBKDF2, HKDF, TLS, SSL, SSH, DTLS, PKI, CA, CRL, OCSP, X509, PEM, DER, PKCS
- **Network/Protocol**: HTTP, HTTPS, TCP, UDP, IP, DNS, DHCP, FTP, SFTP, SMTP, IMAP, POP3, NTP, SNMP, BGP, OSPF, VLAN, MPLS, NAT, ARP, ICMP, REST, SOAP, RPC, gRPC, AMQP, MQTT, WebSocket, URI, URL, API
- **Compliance/Framework**: SOC, AICPA, ISO, NIST, PCI, DSS, GDPR, CCPA, HIPAA, HITECH, FERPA, SOX, COBIT, COSO, ITIL, CMMC, FedRAMP, FISMA, CSA, STAR, ISAE, SSAE, TSC, TSP
- **Identity/Auth**: SAML, OAuth, OIDC, LDAP, RADIUS, TACACS, MFA, SSO, RBAC, ABAC, ACL, IAM, PAM, JIT, SCIM, JWT, TOTP, FIDO
- **Data/Format**: SQL, NoSQL, JSON, XML, YAML, CSV, HTML, PDF, BLOB, ETL, OLAP, OLTP, DDL, DML
- **Infrastructure**: CPU, GPU, RAM, SSD, HDD, NAS, SAN, RAID, VM, OS, LAN, WAN, VPN, DMZ, WAF, IDS, IPS, DLP, SIEM, XDR, EDR, MDR, SOC (as in Security Operations Center), NOC, CDN, CI, CD, CLI, SDK, IDE
- **Standards/Misc**: RFC, IEEE, ANSI, OWASP, CVE, CVSS, CWE, MITRE, TTPs, IOC, IOA, SLA, SLO, SLI, RTO, RPO, BCP, DR, HA, MTTR, MTTD, MTBF, KPI, KRI, GRC, ERM, BIA, PIA, DPIA, QA, UAT, SIT, POC, MVP, EOL, EOS, GA, LTS, RTM

### Layer 2: Frequency Threshold

Only mask terms appearing **3 or more times** in the document. Genuine product names are mentioned repeatedly throughout SOC reports. One-off technical terms naturally get filtered out.

### Layer 3: Context-Based Exclusion

Skip terms that appear near standard-tech context words (within 100 chars before or after). Context exclusion words: "protocol", "standard", "compliant", "compliance", "algorithm", "encryption via", "framework", "specification", "cipher", "suite", "hash", "digest", "certificate", "header", "method", "format", "encoding", "version", "defined in", "according to", "per RFC", "as per".

If **more than 50%** of a term's occurrences appear in standard-tech context, exclude it entirely. This handles cases like a protocol acronym mentioned 5 times, all in technical descriptions.

## Masking

- Each unique detected product gets a numbered placeholder: `[PRODUCT_1]`, `[PRODUCT_2]`, etc.
- Numbering continues from where the existing Pass C product detections left off (to avoid duplicate numbers)
- Replacements are applied longest-match-first to prevent substring shadowing
- Existing `[PLACEHOLDER]` tokens are never touched

## File Structure

| File | Purpose |
|------|---------|
| `utils/genericAllowlist.js` | Static allowlist of ~100-150 tech/compliance terms |
| `services/dynamicProductExtractor.service.js` | Extraction logic: scan, filter, return candidates |
| `tests/llm_validation/dynamicProductExtractor.test.js` | Unit tests |
| `services/sanitization.service.js` | Modified: integrate Pass D.5 between reassembly and Pass E |

## Edge Cases

1. **Terms inside placeholders**: `[VENDOR_NAME]` contains "VENDOR" in all caps — skip anything inside `[...]`
2. **Cipher suite strings**: "ECDHE-RSA-AES256-SHA" should not be masked — these are in the allowlist and appear in standard-tech context
3. **Section headers**: "CC6.1 LOGICAL AND PHYSICAL ACCESS CONTROLS" — SOC section headers are ALL-CAPS but are standard SOC structure. The frequency + context filters handle this.
4. **Numbered list items**: "A1.1", "CC7.2" — SOC control IDs match the ALL-CAPS pattern but are in the allowlist
5. **Hyphenated terms**: "AES-256" is a standard term, not a product — allowlist covers this
6. **Product counter continuity**: If Pass C already masked 85 products (`[PRODUCT_85]`), Pass D.5 starts numbering at 86

## Non-Goals

- No changes to the static `productDictionary.js` — it continues to work in Pass C as before
- No changes to Pass E verification sweep or confidence scoring
- No external API calls — all detection is local
- No UI changes
