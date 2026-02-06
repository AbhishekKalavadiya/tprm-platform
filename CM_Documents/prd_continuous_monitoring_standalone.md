# Product Requirements Document (PRD)

## Product Name
Continuous Monitoring (CM) – Standalone Product

## Document Status
Approved for Development

## Owner
Product Management – Security Platform

## Last Updated
2026-01-14

---

## 1. Product Overview

### 1.1 Problem Statement
Organizations lack continuous, objective visibility into the external cyber risk posture of their vendors, partners, and third parties. Existing approaches rely on periodic assessments, questionnaires, or fragmented tools that are slow, noisy, and hard to operationalize.

### 1.2 Product Vision
Continuous Monitoring (CM) provides **always-on, evidence-backed visibility into third-party cyber risk**, delivered as a **standalone product** that requires no internal integrations, agents, or assessments.

CM answers:
- *What changed in my vendor’s external risk posture?*
- *Is this change material and actionable?*
- *What evidence supports this risk signal?*

### 1.3 Product Positioning
- CM is **not dependent on TPRM**
- CM is **sellable as a standalone SKU**
- CM focuses on **external signals and risk posture**, not control assertions

---

## 2. Goals & Success Metrics

### 2.1 Business Goals
- Enable CM-only sales motion
- Reduce time-to-value to < 24 hours
- Achieve competitive parity with market leaders
- Support land-and-expand into TPRM

### 2.2 Success Metrics (KPIs)
- Time to first finding per vendor
- % of alerts marked actionable
- Alert-to-noise ratio
- CM-only ARR
- Expansion rate from CM to bundled products

---

## 3. Target Users & Personas

### 3.1 Primary Personas
- Security Operations Lead
- Third-Party Risk Analyst
- Procurement Risk Manager

### 3.2 Secondary Personas
- CISO
- GRC Manager (future expansion)

---

## 4. In-Scope Functionality (CM Only)

### 4.1 Vendor & Asset Management
- Create, update, archive vendors
- Associate domains, subdomains, and IP ranges
- Vendor ownership and tagging

### 4.2 Continuous Signal Ingestion
Signals include (tier-dependent):
- Certificate Transparency
- DNS & Passive DNS
- Internet exposure intelligence
- Vulnerability & exploit intelligence
- Malware & botnet telemetry
- Ransomware victim confirmation
- Credential exposure intelligence

### 4.3 Findings & Evidence
- Deterministic finding creation
- Finding lifecycle (open, resolved, suppressed)
- Evidence-backed findings with timestamps
- Deduplication and state tracking

### 4.4 Risk Scoring
- Vendor-level numeric risk score
- Score history & trend visualization
- Materiality-based score changes
- Explainable score drivers

### 4.5 Alerts & Notifications
- Alerts on high-severity findings
- Alerts on material score change
- Email & webhook delivery
- Alert policy configuration

### 4.6 Dashboards & Reporting
- Vendor risk overview
- Findings by severity
- Recent changes timeline
- Executive summary views (Enterprise tier)

### 4.7 APIs & Integrations
- Read-only CM APIs
- Webhook subscriptions
- SIEM / SOAR integration (Enterprise tier)

---

## 5. Out of Scope (Explicit)

The following are NOT included in CM:
- Questionnaires or assessments
- Inherent risk scoring
- Control pass/fail assertions
- Risk acceptance workflows
- Internal configuration scanning

---

## 6. Feature Phasing Alignment

### Phase 1 – CM MVP
- Vendor onboarding
- CT & basic DNS signals
- Findings dashboard
- Basic scoring

### Phase 2 – Growth CM
- Paid intelligence feeds
- Alerts & materiality thresholds
- Score trends & incidents

### Phase 3 – Enterprise CM
- Breach & credential exposure
- API access & exports
- Executive reporting

---

## 7. Non-Functional Requirements

### 7.1 Multi-Tenancy & Security
- Strict tenant data isolation
- Feature gating by tenant
- RBAC enforcement

### 7.2 Performance
- Findings available < 24 hours
- Alert latency < 5 minutes for high severity

### 7.3 Reliability
- Idempotent processing
- Event replay capability
- Graceful feed degradation

### 7.4 Explainability & Auditability
- Immutable evidence storage
- Score change explanations
- Full event timelines

---

## 8. Pricing & Packaging Alignment

- Pricing based on number of vendors monitored
- Intelligence depth varies by tier
- High-cost feeds gated to higher tiers

---

## 9. Dependencies & Assumptions

### Dependencies
- External intelligence providers
- Message bus infrastructure
- Object storage for evidence

### Assumptions
- Customers want fast, low-friction onboarding
- CM buyers prefer clarity over exhaustive data
- Alerts must be actionable to be trusted

---

## 10. Risks & Mitigations

| Risk | Mitigation |
|-----|-----------|
| Alert fatigue | Materiality thresholds, aggregation |
| Feed cost overruns | Tiered execution, rate limits |
| Legal exposure | Passive-first signals, reviewed language |

---

## 11. Launch Criteria

CM is ready for GA when:
- CM-only tenants can onboard vendors
- Findings, scores, and alerts work end-to-end
- Feature gating is enforced
- Pricing tiers are enforced technically

---

## 12. Future Considerations

- CCM overlay
- Industry benchmarking
- Vendor remediation collaboration
- Advanced analytics

---

## 13. Summary

Continuous Monitoring (CM) is a standalone, scalable product that delivers actionable, evidence-backed vendor risk visibility with minimal friction, serving as both a complete solution and a foundation for future expansion.

