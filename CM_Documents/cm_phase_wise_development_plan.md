# Phase-wise Development Plan – Continuous Monitoring (CM)

This document defines a **downloadable, execution-ready development roadmap** for building **Continuous Monitoring (CM) as a standalone product**, aligned with architecture, GTM, and pricing decisions.

---

## Phase 0 – Foundation & Readiness (2–3 Weeks)

### Objectives
- Establish platform readiness for CM
- Lock architectural and product boundaries
- Enable CM as a feature-gated module

### Engineering Tasks
- Implement tenant-level feature flags (`cm_enabled`, `cm_tier`)
- Add CM module skeleton (services, repos, CI/CD)
- Define canonical CM data models (vendors, assets, findings, scores)
- Set up message bus (Kafka / equivalent)
- Implement tenant context resolution & enforcement middleware

### Product & Ops Tasks
- Finalize CM-only SKU definition
- Define pricing tiers (Starter / Growth / Enterprise)
- Write CM product scope & non-goals

### Deliverables
- CM feature flag working end-to-end
- Empty CM UI visible only when enabled
- Architecture & ADRs approved

---

## Phase 1 – CM MVP (Baseline Monitoring) (6–8 Weeks)

### Objectives
- Deliver a sellable CM MVP
- Fast time-to-value
- Minimal paid feed usage

### Engineering Tasks
**Ingestion**
- Certificate Transparency ingestion
- Basic DNS discovery
- Public ransomware leak site monitoring

**Processing**
- Normalization service
- Evidence storage (immutable)
- Finding engine (rule-based, deduplication)

**Scoring**
- Basic vendor risk scoring
- Score snapshot persistence

**API & UI**
- CM vendor onboarding UI
- Findings list & evidence viewer
- Basic score dashboard

### Deliverables
- CM-only customers can onboard vendors
- Findings visible within 24 hours
- No alerts (dashboard-only MVP)

---

## Phase 2 – Growth CM (Core Market Offering) (8–10 Weeks)

### Objectives
- Compete with market leaders
- Enable real-time alerting
- Introduce paid intelligence feeds

### Engineering Tasks
**Ingestion (Paid Feeds)**
- Passive DNS (paid tier)
- Internet exposure intelligence
- Exploit availability feeds
- Malware / botnet telemetry

**Processing Enhancements**
- Delta detection (state change vs noise)
- Finding aggregation into incidents

**Scoring Enhancements**
- Weighted severity scoring
- Time-based decay logic
- Materiality thresholds

**Alerting**
- Email alerts
- Webhook delivery
- Alert policy configuration

**UI Enhancements**
- Score trend timelines
- Incident views
- Alert configuration UI

### Deliverables
- Default “recommended” CM tier
- Actionable alerts
- Competitive feature parity

---

## Phase 3 – Enterprise CM (Breach & Exposure Intelligence) (10–12 Weeks)

### Objectives
- Board-level relevance
- Higher ACV
- Strong differentiation

### Engineering Tasks
**Advanced Intelligence**
- Credential exposure feeds
- Infostealer telemetry
- Ransomware victim confirmation

**Confidence & Explainability**
- Confidence scoring per finding
- Evidence summarization
- Vendor dispute workflow (optional)

**Enterprise Features**
- API access & bulk export
- SIEM / SOAR integrations
- Executive reporting views

### Deliverables
- Enterprise CM SKU
- High-margin add-ons
- Security & compliance-ready product

---

## Phase 4 – Scale, Reliability & Cost Control (Ongoing)

### Objectives
- Protect margins
- Improve reliability
- Prepare for large tenants

### Engineering Tasks
- Per-tenant rate limiting
- Feed prioritization by tier
- Backpressure & retry logic
- Observability (latency, error rate, feed health)
- Cost attribution per tenant

### Deliverables
- Stable gross margins at scale
- Predictable performance
- Operational dashboards

---

## Phase 5 – Expansion Readiness (Optional, Post-Traction)

### Objectives
- Enable future products without rework
- Prepare for CCM & TPRM expansion

### Engineering Tasks
- Finding → inferred control mapping (disabled by default)
- Control metadata model (no assertions yet)
- Cross-module vendor mapping (CM ↔ TPRM)

### Deliverables
- CCM-ready foundation
- Clean land-and-expand path

---

## Summary Timeline

| Phase | Duration | Outcome |
|------|----------|---------|
| Phase 0 | 2–3 weeks | Platform ready |
| Phase 1 | 6–8 weeks | CM MVP |
| Phase 2 | 8–10 weeks | Market-ready CM |
| Phase 3 | 10–12 weeks | Enterprise CM |
| Phase 4 | Ongoing | Scale & margin |
| Phase 5 | Optional | Expansion ready |

---

## Final Note

This phased plan:
- Minimizes upfront cost
- Aligns with pricing tiers
- Supports CM-only GTM
- Avoids premature CCM complexity

It is designed so **each phase is independently sellable**.

