# Continuous Monitoring (CM)
# Website-Only Onboarding & Automatic Asset Discovery Model

## Purpose
This document explains the **CM onboarding philosophy and system behavior** where **CM users only provide a website (domain) URL**, and **all other technical details are automatically discovered and monitored by the system**.

This model is designed to:
- Minimize user effort
- Reduce onboarding friction
- Support fast CM-only adoption
- Align with how leading CM products operate

---

## 1. Core Principle

> **CM users should never be required to understand or provide technical infrastructure details.**

The **only mandatory input** from a CM user is:

```
Primary Website / Domain
(e.g., examplevendor.com)
```

Everything else is **discovered, inferred, and monitored automatically**.

---

## 2. Why Website-Only Onboarding Is the Right Model

### Business Reasons
- Faster onboarding (minutes, not days)
- Easier sales demos
- Lower customer effort
- Non-technical users can onboard vendors

### Technical Reasons
- External attack surface can be inferred from domains
- Public internet telemetry is domain-driven
- Most CM signals originate from DNS, certificates, and IPs

---

## 3. CM Onboarding Flow (User Perspective)

### Step 1: Add Vendor

User action:
```
Vendor Name: Acme Corp
Website: https://acme.com
```

No other fields are required.

---

### Step 2: Automatic Discovery (System-Driven)

Once the website is saved, CM automatically performs:

- Domain normalization
- Subdomain discovery
- Certificate enumeration
- DNS resolution
- IP address discovery
- ASN & hosting provider mapping

This process is fully automated and invisible to the user.

---

## 4. Automatic Data Discovery Layers

### 4.1 Domain & DNS Discovery

From the primary domain, CM discovers:
- Subdomains (e.g., api.acme.com, mail.acme.com)
- MX, TXT, SPF, DKIM records
- DNS changes over time

Used connectors:
- Certificate Transparency
- DNS & Passive DNS

---

### 4.2 IP & Infrastructure Discovery

From DNS results, CM discovers:
- IPv4 / IPv6 addresses
- Hosting ASN
- Cloud provider (AWS, Azure, GCP)
- Geolocation (coarse)

Used connectors:
- IP intelligence
- Exposure intelligence

---

### 4.3 Service & Exposure Detection

From discovered IPs and domains, CM identifies:
- Open services (inferred, not intrusive)
- TLS configuration
- Deprecated protocols

No credentials or access are required.

---

### 4.4 Threat & Breach Intelligence Correlation

Discovered domains and IPs are correlated with:
- Malware & botnet telemetry
- Ransomware victim disclosures
- Credential exposure intelligence
- Paste & leak monitoring

---

## 5. What Users Do NOT Need to Provide

CM explicitly does **not** ask users for:
- IP ranges
- Cloud account access
- API keys
- Credentials
- Network diagrams
- Asset inventories

This keeps CM:
- Low friction
- Low risk
- Easy to adopt

---

## 6. Data Model (Simplified)

### User Input

```json
{
  "vendor_name": "Acme Corp",
  "primary_domain": "acme.com"
}
```

### System-Generated Assets

```json
{
  "domains": ["acme.com", "api.acme.com"],
  "ips": ["1.2.3.4"],
  "asn": "AS13335",
  "certificates": ["cert-uuid"],
  "services": ["https", "smtp"]
}
```

---

## 7. Continuous Discovery (Not One-Time)

CM continuously:
- Discovers new subdomains
- Detects infrastructure changes
- Tracks asset churn
- Updates risk posture automatically

User does **not** need to re-enter data.

---

## 8. User Visibility & Control

### What the User Sees
- Primary domain
- Discovered assets (read-only)
- Findings and risk scores
- Change timelines

### What the User Can Edit
- Vendor name
- Primary website
- Optional tags

Advanced inputs (IP allowlists, exclusions) are **optional and hidden by default**.

---

## 9. Safety, Legal & Ethical Considerations

- Passive-first discovery
- No credentialed access
- No intrusive scanning by default
- Publicly observable data only

This reduces legal and compliance risk.

---

## 10. Comparison to High-Friction Models

| Approach | User Effort | Adoption |
|-------|-----------|---------|
| Website-only CM | Very Low | High |
| Asset inventory upload | Medium | Low |
| Credential-based scanning | High | Very Low |

---

## 11. When Additional Inputs May Be Optional

Only for advanced tiers:
- Allowlist of owned domains
- Exclusion of third-party SaaS domains
- Critical asset tagging

These are **never mandatory**.

---

## 12. Summary

The CM system is intentionally designed so that:

> **Users provide only a website URL, and the platform automatically discovers, monitors, and correlates all relevant external risk signals.**

This model enables fast adoption, reduces friction, and aligns with best-in-class CM platforms.

