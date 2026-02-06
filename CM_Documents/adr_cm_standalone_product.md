# Architecture Decision Record (ADR)

## Title
Continuous Monitoring (CM) as a Standalone Product Module

## Status
**Accepted**

## Date
2026-01-14

## Authors
Platform & Product Architecture Team

---

## 1. Context

The platform currently supports multiple risk-related capabilities, including Third-Party Risk Management (TPRM) and Continuous Monitoring (CM). Market analysis and go-to-market strategy indicate strong demand for **Continuous Monitoring as a standalone product**, independent of TPRM workflows.

Key drivers:
- Faster sales cycles for CM-only buyers
- Buyers who want monitoring without questionnaires or assessments
- Ability to land with CM and expand later into TPRM
- Competitive alignment with market offerings (e.g., standalone cyber risk monitoring tools)

Constraints and requirements:
- CM must be fully usable without TPRM
- CM must be licensable and deployable independently
- CM data and workflows must not depend on TPRM entities or logic
- The architecture must still allow optional future bundling with TPRM

---

## 2. Decision

We will design and operate **Continuous Monitoring (CM) as a fully standalone product module**, with its own:
- Vendor/entity model
- APIs
- User interface
- Licensing and feature flags
- Data storage and processing pipelines

TPRM will be treated as an **optional downstream consumer of CM data**, not a prerequisite or dependency.

This establishes a **one-way dependency**:

**CM → TPRM (optional)**

TPRM must never be required for CM to function.

---

## 3. Scope of Standalone CM

CM as a standalone product includes:
- Vendor onboarding (domains, IPs, assets)
- Continuous external signal ingestion
- Findings generation
- Vendor-centric risk scoring
- Alerting and notifications
- Dashboards and reporting
- APIs for data access and integration

CM explicitly excludes:
- Inherent risk scoring
- Questionnaires and assessments
- Control pass/fail assertions
- Risk acceptance workflows

---

## 4. Architectural Principles

### 4.1 Platform + Modules Model

The platform is structured as:

- **Core Platform Services**: Auth, tenants, billing, RBAC
- **CM Module**: Independent product
- **TPRM Module**: Optional application consuming CM data

CM is not embedded inside TPRM.

---

### 4.2 Vendor / Entity Separation

CM maintains its own vendor registry:

- CM vendors are onboarded directly into CM
- Vendor lifecycle (create, update, archive) is owned by CM

If TPRM is enabled, vendors may be optionally mapped:

- CM Vendor ↔ TPRM Vendor mapping
- Mapping is additive, not required

This avoids tight coupling between modules.

---

## 5. Tenant & Licensing Model

Each tenant supports **module-level licensing flags**:

```
features: {
  cm: true | false,
  tprm: true | false
}
```

Valid configurations:
- CM only (cm=true, tprm=false)
- CM + TPRM (cm=true, tprm=true)

Invalid configuration:
- TPRM without CM (tprm=true, cm=false)

CM is considered the foundational module.

---

## 6. API Architecture

### 6.1 CM APIs (Authoritative)

CM exposes independent APIs, including:
- Vendor management
- Findings retrieval
- Risk score access
- Alert configuration

These APIs are:
- Tenant-scoped
- Feature-gated by `cm` flag
- Read/write where appropriate

### 6.2 TPRM Consumption Model

When TPRM is enabled:
- TPRM services may call CM APIs (read-only)
- CM services must never call TPRM APIs

This enforces a clean, one-directional dependency.

---

## 7. UI Architecture

### 7.1 Standalone CM UI

When CM is enabled:
- CM has a complete, self-sufficient UI
- Navigation includes vendors, findings, scores, alerts

When CM is disabled:
- CM UI is completely hidden

### 7.2 Bundled Experience

When both CM and TPRM are enabled:
- CM UI remains intact
- TPRM UI may reference CM data contextually

No CM functionality is hidden behind TPRM screens.

---

## 8. Data Ownership & Isolation

- CM owns all CM-generated data (events, findings, scores, alerts)
- All CM data is tenant-scoped
- TPRM may reference CM data but does not own it

This simplifies data governance and auditability.

---

## 9. Consequences

### Positive Outcomes
- CM can be sold independently
- Faster onboarding and time-to-value
- Lower sales and implementation friction
- Clear product messaging
- Strong foundation for land-and-expand strategy

### Trade-offs
- Slight duplication of vendor concepts across modules
- Additional mapping logic when both modules are enabled

These trade-offs are acceptable to preserve modularity and GTM flexibility.

---

## 10. Alternatives Considered

### Alternative 1: CM embedded inside TPRM
- Rejected due to tight coupling and poor standalone GTM

### Alternative 2: Shared vendor model only
- Rejected due to forced dependency and reduced flexibility

---

## 11. Future Considerations

This ADR enables future enhancements without re-architecture:
- CCM layered on top of CM
- Advanced analytics and benchmarking
- Industry-specific CM SKUs
- Marketplace integrations

Separate ADRs will be created for these extensions.

---

## 12. Summary

This ADR establishes Continuous Monitoring as a **first-class, standalone product** with clear ownership, clean boundaries, and optional integration with TPRM.

This decision supports current market demand while preserving long-term platform extensibility and revenue growth.

