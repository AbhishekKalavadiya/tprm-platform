# Continuous Monitoring (CM) - Comprehensive Understanding Document

**Created:** 2026-01-19  
**Purpose:** Synthesized understanding of the Continuous Monitoring standalone product

---

## Executive Summary

**Continuous Monitoring (CM)** is a standalone SaaS product that provides always-on, evidence-backed visibility into third-party cyber risk through external signals. It operates independently of TPRM and serves as a low-friction entry point for customers who want continuous vendor risk intelligence without questionnaires or assessments.

### Core Value Proposition
- **Fast Time-to-Value:** < 24 hours from onboarding to first findings
- **Minimal Friction:** Users only provide vendor website URLs
- **Evidence-Backed:** All findings tied to immutable evidence
- **Actionable Intelligence:** Alerts only on material risk changes

---

## 1. Product Architecture & Design Decisions

### 1.1 Independent Module Model

**Key Decision:** Both **TPRM** and **CM** are **first-class, independent products** that can operate completely standalone.

**Module Independence:**
- TPRM can function without CM
- CM can function without TPRM
- Neither module requires the other
- Both can be sold separately or together

**Optional Integration:**
When both modules are enabled for a tenant:
- TPRM **MAY** consume CM risk scores/findings (opt-in)
- This integration is **optional**, not required
- Integration is one-way: TPRM reads from CM (if enabled)
- CM never depends on TPRM data

**Architecture:**
```
Core Platform (Auth, Tenants, Billing)
    ├── TPRM Module (Independent)
    └── CM Module (Independent)
```

**Dependency Flow:**
- TPRM ↔ CM: **NO dependency in either direction**
- Optional Integration: If both enabled, TPRM can consume CM scores (opt-in)

### 1.2 Multi-Tenant Feature Gating

Every tenant has feature flags:
```json
{
  "tprm_enabled": true | false,
  "cm_enabled": true | false,
  "cm_tier": "starter" | "growth" | "enterprise"
}
```

**Valid Configurations:**
- ✅ TPRM only (tprm=true, cm=false)
- ✅ CM only (cm=true, tprm=false)
- ✅ Both TPRM + CM (tprm=true, cm=true)
- ❌ Neither (tprm=false, cm=false)

### 1.3 Defense-in-Depth Enforcement

CM enablement is checked at EVERY layer:
1. **Ingestion** - Drops events for disabled tenants
2. **Processing** - Re-validates before normalization
3. **Data Access** - Filters queries by tenant_id
4. **API Gateway** - Blocks CM endpoints
5. **UI** - Hides CM navigation completely

---

## 2. Event-Driven Processing Pipeline

### 2.1 Canonical Flow

```
External Event → Ingestion → Normalization → Finding Engine 
    → Risk Scoring → Alerting → UI/API
```

**Event Topics:**
- `raw.signal.event` - Raw external signals
- `normalized.asset.event` - Enriched events
- `security.finding.created` - Deterministic findings
- `risk.score.updated` - Material score changes

### 2.2 Service Decomposition

```
/cm
 ├─ ingestion-service      # Pulls external feeds
 ├─ normalization-service  # Enriches & validates
 ├─ finding-service        # Rule-based finding creation
 ├─ scoring-service        # Vendor risk calculation
 ├─ alerting-service       # Policy-based notifications
 └─ cm-query-api          # Read-only data access
```

All services are:
- **Stateless**
- **Tenant-aware**
- **Event-driven**

---

## 3. Connector Framework (Extensible Integrations)

### 3.1 Connector Architecture

**Concept:** External data sources (CT logs, DNS, threat intel) are implemented as **Connectors**, not hard-coded logic.

**Connector Lifecycle:**
```
DRAFT → CONFIGURED → APPROVED → ACTIVE → DISABLED
```

**Ownership Model:**

| Layer | Scope | Who Manages |
|-------|-------|-------------|
| Connector Definition | Global | Super Admin |
| Connector Approval | Global | Super Admin |
| Connector Enablement | Per Tenant | Auto (based on tier) |
| Secrets/Config | Per Tenant | Encrypted Vault |

### 3.2 Connector Types

| Type | Description | Example |
|------|-------------|---------|
| Pull API | Periodic REST polling | Passive DNS |
| Stream | Continuous feed | Certificate Transparency |
| Scraper | Public endpoint fetch | Ransomware leak sites |
| File Feed | CSV/JSON drop | Threat intel dumps |
| **News Monitor** | **Media & news tracking** | **Security blogs, press releases** |

### 3.3 Signal Categories & Sources

**Technical Signals:**
- Certificate Transparency (CT)
- DNS & Passive DNS
- Internet exposure intelligence
- Vulnerability & exploit intelligence
- Malware & botnet telemetry
- IP reputation

**Breach & Compromise Signals:**
- Ransomware victim confirmation
- Credential exposure intelligence
- Data leak monitoring
- Paste site monitoring

**News & Media Signals:**
- **Security news blogs** (BleepingComputer, SecurityWeek, The Hacker News)
- **Breach disclosure sites** (DataBreaches.net, Have I Been Pwned)
- **Official company press releases**
- **Financial news** (Bloomberg, Reuters) - for business continuity risk
- **Regulatory announcements** (SEC filings, FTC actions)
- **Social media** (official vendor accounts) - for incident awareness

### 3.4 Connector Definition Schema

```json
{
  "connector_id": "passive_dns_v1",
  "name": "Passive DNS Provider",
  "type": "PULL_API",
  "base_url": "https://api.provider.com",
  "auth_type": "API_KEY",
  "required_fields": ["api_key", "rate_limit_per_min"],
  "supports_tiers": ["growth", "enterprise"],
  "output_schema": "raw.signal.event",
  "status": "ACTIVE"
}
```

### 3.4 Why Connectors Are NOT Per-Tenant

**Critical Reasons:**
- **Security:** Prevent tenants adding unsafe APIs
- **Legal:** Centralized approval required
- **Cost:** Prevent uncontrolled API usage
- **Consistency:** Same behavior across tenants
- **GTM:** Tier-based feature gating

---

## 4. Website-Only Onboarding Model

### 4.1 User Input (Minimal)

```json
{
  "vendor_name": "Acme Corp",
  "primary_domain": "acme.com"
}
```

**That's it.** No IP ranges, no credentials, no diagrams.

### 4.2 Automatic Discovery

From the domain, CM automatically discovers:
- **DNS:** Subdomains, MX, TXT, SPF, DKIM
- **Infrastructure:** IPs, ASN, hosting provider, geolocation
- **Services:** Open ports, TLS config, deprecated protocols
- **Threats:** Malware, breaches, credential exposure

**Discovery is:**
- Passive-first (non-intrusive)
- Continuous (not one-time)
- Automatic (no user action required)

### 4.3 Asset Model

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

## 5. News & Media Impact on Risk Scoring

### 5.1 News Monitoring Integration

**How News Is Processed:**
```
News Source → News Connector → Finding Engine
    → Severity Classification → Score Impact
```

**News Finding Schema:**
```json
{
  "finding_id": "uuid",
  "type": "NEWS_EVENT",
  "event_category": "BREACH" | "RANSOMWARE" | "LAWSUIT" | "FINANCIAL",
  "severity": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO",
  "headline": "Acme Corp Discloses Data Breach Affecting 1M Users",
  "source": "SecurityWeek",
  "source_url": "https://...",
  "published_date": "2026-01-18",
  "confidence": 0.9,
  "score_impact": "+30"  // Points added to vendor score
}
```

### 5.2 News Event Severity Classification

**CRITICAL (Score +30 to +50):**
- ✅ Confirmed data breach disclosure
- ✅ Active ransomware attack
- ✅ Major data leak (>100k records)
- ✅ Regulatory enforcement action with fine

**HIGH (Score +15 to +25):**
- ⚠️ Security incident under investigation
- ⚠️ Credential exposure confirmed
- ⚠️ Critical vulnerability in vendor's product
- ⚠️ Class-action lawsuit filed (data-related)

**MEDIUM (Score +5 to +10):**
- ⚠️ Minor security incident
- ⚠️ Non-security lawsuit
- ⚠️ Financial distress (missed earnings)
- ⚠️ Key executive departure (CISO, CEO)

**LOW (Score +1 to +3):**
- ℹ️ Security audit published
- ℹ️ Compliance certification mentioned
- ℹ️ Security team hiring announcements

**INFORMATIONAL (Score ±0):**
- Product launches
- Routine press releases
- General media mentions
- Positive security news

### 5.3 Confidence Scoring

News findings include confidence scores based on:
- **Source credibility:** Official > Verified blog > Social media
- **Direct mention:** Company confirmed > Third-party report
- **Evidence quality:** Links, screenshots > Allegations

```json
{
  "confidence": 0.95,  // Company press release
  "confidence": 0.85,  // Verified security blog
  "confidence": 0.65,  // Unverified social media
  "confidence": 0.40   // Rumor/allegation
}
```

**Scoring Impact = Severity × Confidence**

Example:
```
Breach (severity: +30) × High confidence (0.9) = +27 score impact
Lawsuit (severity: +10) × Low confidence (0.4) = +4 score impact
```

### 5.4 Temporal Decay

News impact decreases over time:
- **0-7 days:** Full impact (100%)
- **7-30 days:** Moderate impact (70%)
- **30-90 days:** Low impact (40%)
- **90+ days:** Historical context only (10%)

**Exception:** Unresolved incidents maintain full impact until resolved.

### 5.5 De-duplication

News findings are deduplicated:
- Same event from multiple sources → Single finding (highest confidence)
- Follow-up articles → Update existing finding
- New developments → New finding linked to original

---

## 6. Data Model

### 5.1 Core Entities (Tenant-Scoped)

**CM Vendors:**
```sql
cm_vendors (
  vendor_id UUID,
  tenant_id UUID,
  name TEXT,
  primary_domain TEXT,
  created_at TIMESTAMP
)
```

**CM Findings:**
```sql
cm_findings (
  finding_id UUID,
  tenant_id UUID,
  vendor_id UUID,
  severity TEXT,
  status TEXT,  -- OPEN, RESOLVED, SUPPRESSED
  evidence_ref UUID,
  created_at TIMESTAMP
)
```

**CM Scores:**
```sql
cm_scores (
  score_id UUID,
  tenant_id UUID,
  vendor_id UUID,
  score NUMERIC,
  score_date TIMESTAMP
)
```

**CM Alerts:**
```sql
cm_alerts (
  alert_id UUID,
  tenant_id UUID,
  vendor_id UUID,
  alert_type TEXT,
  severity TEXT,
  sent_at TIMESTAMP
)
```

### 5.2 Evidence Storage

- **Immutable:** Evidence never deleted or modified
- **Timestamped:** Every event has observed_at
- **Referenced:** Findings link to evidence by ID
- **Object Store:** Raw evidence in S3/equivalent

---

## 6. Phased Development Plan

### Phase 0 – Foundation (2-3 Weeks)
**Deliverables:**
- Tenant feature flags (`cm_enabled`, `cm_tier`)
- CM skeleton services & repos
- Data models & message bus
- Middleware enforcement

### Phase 1 – CM MVP (6-8 Weeks)
**Signals:**
- Certificate Transparency
- Basic DNS
- Ransomware leak sites

**Features:**
- Vendor onboarding UI
- Findings list
- Basic risk scores
- No alerts (dashboard-only)

**Goal:** CM-only customers can onboard vendors & see findings in < 24 hours

### Phase 2 – Growth CM (8-10 Weeks)
**Signals (Paid):**
- Passive DNS
- Exposure intelligence
- Exploit feeds
- Malware/botnet telemetry

**Features:**
- Email & webhook alerts
- Score trend timelines
- Alert policy configuration
- Material change detection

**Goal:** Competitive parity with market leaders

### Phase 3 – Enterprise CM (10-12 Weeks)
**Signals (Premium):**
- Credential exposure
- Infostealer telemetry
- Ransomware victim confirmation

**Features:**
- API access & bulk export
- SIEM/SOAR integrations
- Executive reporting
- High-margin add-ons

### Phase 4 – Scale & Reliability (Ongoing)
- Per-tenant rate limiting
- Feed prioritization by tier
- Cost attribution
- Observability dashboards

---

## 7. API Architecture

### 7.1 Super Admin APIs (Connector Management)

```
POST   /api/admin/cm/connectors              # Create connector
PUT    /api/admin/cm/connectors/{id}         # Update config
POST   /api/admin/cm/connectors/{id}/validate # Test connection
POST   /api/admin/cm/connectors/{id}/approve # Approve
POST   /api/admin/cm/connectors/{id}/activate # Enable globally
GET    /api/admin/cm/connectors              # List all
```

### 7.2 Internal APIs (Tenant Connector Enablement)

```
POST   /api/internal/cm/tenant-connectors    # Enable for tenant
DELETE /api/internal/cm/tenant-connectors/{id} # Disable for tenant
GET    /api/internal/cm/connectors/active    # Get active connectors
```

### 7.3 Tenant APIs (CM Data Access)

```
GET /api/cm/vendors                          # List vendors
GET /api/cm/vendors/{id}/findings            # Get findings
GET /api/cm/vendors/{id}/score               # Get risk score
GET /api/cm/vendors/{id}/score-history       # Score trends
GET /api/cm/alerts                           # List alerts
```

All APIs:
- Tenant-scoped by auth context
- Feature-gated by `cm_enabled`
- Read-only for tenants (except vendor CRUD)

---

## 8. UI Architecture

### 8.1 Tenant UI (When CM Enabled)

**Navigation:**
```
Dashboard
├── Overview (CM-specific metrics)
├── Vendors
├── Findings (by severity, vendor, date)
├── Alerts
├── Reports
└── Settings
    └── CM Settings
        ├── Connectors (enable/disable)
        └── Alert Policies
```

**Key Screens:**
- **Vendor Onboarding:** Single-field form (website URL)
- **Findings List:** Filterable, sortable, evidence-linked
- **Vendor Detail:** Score, timeline, findings, assets
- **Alerts Dashboard:** Triggered alerts with context

### 8.2 Super Admin UI (Connector Management)

**Navigation:**
```
Super Admin
├── Tenants
├── CM Management
│   ├── Connectors (add, approve, activate)
│   ├── Connector Requests (approval queue)
│   ├── Execution Health (metrics)
│   └── Audit Logs
```

**Connector Workflow:**
1. Add Connector (metadata, auth, fields)
2. Test Connection (validation)
3. Submit for Approval
4. Approve/Reject
5. Activate Globally
6. Auto-enable per tenant tier

---

## 9. Security & Governance

### 9.1 Tenant Isolation

- Every query filtered by `tenant_id`
- Tenant ID derived from auth context (NEVER from client)
- Message bus metadata includes `tenant_id`
- Defense-in-depth at all layers

### 9.2 Connector Security

- **Secrets:** Stored in vault, not DB
- **Approval:** Security & legal review before activation
- **Rate Limits:** Per-connector, per-tenant caps
- **Audit:** All changes logged with who/when/what

### 9.3 Evidence Integrity

- **Immutable:** Evidence cannot be edited
- **Timestamped:** Every finding has provenance
- **Explainable:** Score changes show evidence trail

---

## 10. Pricing & GTM Alignment

### Tier Model

| Tier | Signals | Features | Target Customer |
|------|---------|----------|-----------------|
| **Starter** | CT, Basic DNS, Public Leaks | Dashboard only | SMB, trials |
| **Growth** | + Passive DNS, Exposure, Exploits | Alerts, trends | Mid-market |
| **Enterprise** | + Credential exposure, Breach intel | API, SIEM, exec reports | Large enterprise |

**Pricing:**
- Based on # of vendors monitored
- Intelligence depth varies by tier
- High-cost feeds gated to higher tiers

**GTM Strategy:**
- CM-only sales motion (standalone SKU)
- Land with CM → Expand to TPRM
- Fast onboarding (< 24 hours)

---

## 11. Key Success Metrics

### Business KPIs
- Time to first finding per vendor
- % of alerts marked actionable
- Alert-to-noise ratio
- CM-only ARR
- Expansion rate (CM → TPRM)

### Technical KPIs
- Finding availability (< 24 hours)
- Alert latency (< 5 minutes for high severity)
- Connector uptime
- Cost per tenant
- Error rate per connector

---

## 12. Critical Design Principles

### Do's ✅
- Enforce CM gating at EVERY layer
- Derive tenant_id from auth context
- Store immutable evidence
- Provide explainable scores
- Support tier-based execution
- Enable fast, low-friction onboarding
- Keep CM independent of TPRM

### Don'ts ❌
- Accept tenant_id from client
- Hard-code external data sources
- Let tenants create connectors
- Require technical infrastructure details
- Perform intrusive scanning by default
- Mix CM logic into core services
- Create TPRM dependency

---

## 13. Future Extensibility

This architecture intentionally supports:
- **CCM (Continuous Controls Monitoring):** Mapping findings to inferred controls
- **Compliance Reporting:** Industry-specific benchmarks
- **Advanced Analytics:** ML-based risk prediction
- **Marketplace:** Third-party connector ecosystem
- **Industry SKUs:** Vertical-specific CM products

**Separate ADRs will be created when these are pursued.**

---

## 14. Implementation Readiness Checklist

### Infrastructure
- [ ] Message bus (Kafka/equivalent) deployed
- [ ] Object storage for evidence
- [ ] Secret vault for connector credentials
- [ ] Monitoring & observability stack

### Platform
- [ ] Tenant feature flags (`cm_enabled`, `cm_tier`)
- [ ] Middleware for feature gating
- [ ] Tenant context resolution
- [ ] RBAC for Super Admin

### Services
- [ ] Ingestion service skeleton
- [ ] Normalization service
- [ ] Finding engine (rule-based)
- [ ] Scoring engine
- [ ] Alerting service
- [ ] CM Query API

### UI
- [ ] Super Admin connector management
- [ ] Tenant vendor onboarding
- [ ] Findings dashboard
- [ ] Score visualization

### Data Models
- [ ] `cm_connectors` (global)
- [ ] `cm_tenant_connectors` (tenant-scoped)
- [ ] `cm_vendors`
- [ ] `cm_findings`
- [ ] `cm_scores`
- [ ] `cm_alerts`

---

## 15. Summary

**Continuous Monitoring (CM)** is architected as a **production-grade, multi-tenant, event-driven platform** that:

1. **Operates standalone** (no TPRM dependency)
2. **Auto-discovers assets** from website URLs
3. **Processes external signals** through connectors
4. **Generates actionable findings** with evidence
5. **Calculates vendor risk scores** with explainability
6. **Delivers material alerts** (low noise)
7. **Supports tier-based pricing** (Starter/Growth/Enterprise)
8. **Scales safely** through defense-in-depth isolation
9. **Extends cleanly** to CCM and future products

The design prioritizes:
- **Fast time-to-value** (< 24 hours)
- **Minimal friction** (website-only onboarding)
- **Strong governance** (Super Admin control)
- **Predictable costs** (rate limits, tier gating)
- **Enterprise trust** (immutable evidence, audit trails)

This foundation supports both CM-only sales and land-and-expand into TPRM, positioning the platform for sustainable growth.

---

**End of Document**
