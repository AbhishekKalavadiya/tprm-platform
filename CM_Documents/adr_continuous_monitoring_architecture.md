# Architecture Decision Record (ADR)

## Title
Multi-Tenant Continuous Monitoring (CM) Platform – Event → Finding → Score → Alert

## Status
**Accepted**

## Date
2026-01-14

## Authors
Engineering Architecture Team

---

## 1. Context

The organization is building a **Continuous Monitoring (CM)** capability as part of a multi-tenant SaaS platform. The platform serves multiple client tenants, each with isolated data and configurable feature access.

Key business and technical constraints:
- CM must be **enabled or disabled per tenant** by a Super Admin.
- Only tenants with CM enabled can ingest, process, and view CM data.
- CM must support **event-driven ingestion** from external intelligence feeds.
- The system must scale horizontally while maintaining **strict tenant isolation**.
- CM must provide explainable outputs: findings, risk scores, and alerts.
- The architecture must be extensible for future capabilities (e.g., control assurance / CCM).

---

## 2. Decision

We will implement Continuous Monitoring as a **globally deployed, event-driven subsystem** with **tenant-level activation and enforcement at every layer**.

The CM pipeline will follow a strict processing sequence:

**External Event → Normalized Event → Finding → Risk Score Update → Alert**

Key decisions:
- CM is gated by a **tenant feature flag (`cm_enabled`)**.
- CM services run for all tenants but **process data only for enabled tenants**.
- All events and data are **tenant-scoped via `tenant_id`**.
- Findings (not raw events) are the only inputs into risk scoring.
- Alerts are generated only for **material risk changes or high-severity findings**.

---

## 3. Architecture Overview

### 3.1 Logical Architecture

The CM system consists of the following services:

- Ingestion Service
- Normalization Service
- Evidence Store
- Finding Engine
- Risk Scoring Engine
- Alerting Service
- CM Query API (read-only)

An event bus (Kafka / equivalent) connects all processing stages.

CM is treated as a **feature module**, not a tenant-specific deployment.

---

## 4. Tenant & Feature Gating Model

### 4.1 Tenant Configuration

Each tenant record includes:

- `tenant_id`
- `cm_enabled` (boolean)
- `cm_tier` (starter | growth | enterprise)

This flag controls:
- Data ingestion
- Event processing
- API access
- UI visibility

### 4.2 Enforcement Strategy (Defense in Depth)

CM enablement is enforced at:
1. Ingestion layer
2. Processing services
3. Data access layer
4. API gateway
5. UI feature visibility

Even if one layer fails, others prevent data leakage or unauthorized access.

---

## 5. Event Processing Sequence (Authoritative Flow)

### 5.1 Sequence Definition

1. **External Event Occurs**
   - Example: certificate expiry, exposed service, credential leak

2. **Ingestion Service**
   - Checks `cm_enabled` for tenant
   - Drops event if CM is disabled
   - Publishes `raw.signal.event`

3. **Normalization Service**
   - Re-validates `cm_enabled`
   - Normalizes and enriches event data
   - Stores immutable raw evidence

4. **Finding Engine**
   - Applies deterministic rules
   - Deduplicates findings
   - Creates or updates findings
   - Emits `security.finding.created`

5. **Risk Scoring Engine**
   - Consumes findings only
   - Recalculates vendor risk score
   - Persists score snapshots
   - Emits `risk.score.updated` on material change

6. **Alerting Service**
   - Applies severity and policy thresholds
   - Dispatches alerts (email, webhook, SIEM)

7. **CM Query API**
   - Read-only access to findings, scores, and evidence
   - Strictly tenant-scoped

---

## 6. Data Model Decisions

### 6.1 Tenant-Scoped Storage

All CM data tables include `tenant_id`:

- `cm_findings`
- `cm_scores`
- `cm_alerts`
- `cm_evidence_refs`

Tenant ID is **never accepted from the client**; it is derived from the authenticated context.

### 6.2 Evidence Handling

- Raw evidence is immutable and timestamped
- Evidence is stored separately (object storage)
- Findings and scores reference evidence by ID

This supports auditability and explainability.

---

## 7. API & UI Access Model

### 7.1 API Gateway

- Resolves tenant context from authentication
- Enforces CM feature gating middleware
- Blocks CM endpoints if `cm_enabled = false`

### 7.2 UI Behavior

- CM navigation and pages are hidden when CM is disabled
- No partial or degraded CM UI is shown
- CM appears immediately when enabled

---

## 8. Non-Goals (Explicitly Out of Scope)

The following are intentionally excluded from this architecture:

- Control pass/fail assertions (CCM)
- Internal customer configuration scanning
- Policy enforcement or remediation execution
- Unlimited flat-rate monitoring

These may be added in future ADRs.

---

## 9. Consequences

### Positive
- Clear separation of concerns
- Strong tenant isolation
- Predictable cost and pricing alignment
- Fast onboarding and time-to-value
- Clean migration path to CCM

### Trade-offs
- More services to operate
- Event-driven complexity
- Requires strong observability and tracing

These trade-offs are acceptable given scalability and GTM requirements.

---

## 10. Future Considerations

This architecture intentionally supports future enhancements:
- Mapping findings to inferred controls
- Control drift detection
- Compliance reporting
- Tier-based execution depth

A separate ADR will be created when CCM is introduced.

---

## 11. Summary

This ADR defines a **production-grade, multi-tenant Continuous Monitoring architecture** that is:
- Event-driven
- Tenant-gated
- Explainable
- Scalable
- GTM-aligned

The system converts external security signals into actionable findings, risk scores, and alerts while preserving tenant isolation and future extensibility.

