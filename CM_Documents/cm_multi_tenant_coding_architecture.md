ENGINEERING ARCHITECTURE: Multi-Tenant Continuous Monitoring (CM) System

Design Goals:
- Multi-tenant SaaS
- CM enabled per tenant by Super Admin
- Strict tenant data isolation
- Event-driven, scalable, and secure
- Easy to extend to future CCM

1. Core Concept
CM is a global feature module that runs for all tenants but processes and exposes data ONLY when:
- Tenant.cm_enabled = true

2. Tenant Configuration Model

tenants table:
- tenant_id (UUID)
- tenant_name
- cm_enabled (boolean)
- cm_tier (starter | growth | enterprise)
- created_at

This flag controls:
- Ingestion
- Processing
- API visibility
- UI visibility

3. Authentication & Tenant Context
Every request resolves context:
{
  tenant_id,
  user_id,
  roles,
  features: { cm: true | false }
}

CM feature-gate middleware:
- Blocks all CM APIs if cm_enabled = false

4. Service Decomposition

/cm
 ├─ ingestion-service
 ├─ normalization-service
 ├─ finding-service
 ├─ scoring-service
 ├─ alerting-service
 └─ cm-query-api

All services are:
- Stateless
- Tenant-aware
- Event-driven

5. Ingestion Service
Responsibilities:
- Pull external feeds (CT, DNS, exposure, etc.)
- Filter tenants where CM is disabled
- Publish raw events

Pseudo-logic:
for tenant in tenants:
  if tenant.cm_enabled:
    fetch_signals(tenant)
    publish(raw.signal.event)

6. Message Bus

All events include tenant_id.
Logical isolation via metadata (recommended initially).
Topics:
- raw.signal.event
- normalized.asset.event
- security.finding.created
- risk.score.updated

7. Normalization & Processing

Each worker:
- Reads event
- Verifies tenant.cm_enabled
- Normalizes and enriches
- Stores evidence
- Emits downstream event

Defense-in-depth ensures isolation even if one layer fails.

8. Data Storage Model

Shared DB with tenant-scoped rows:

cm_findings:
- finding_id
- tenant_id
- vendor_id
- severity
- status
- created_at

All queries MUST filter by tenant_id derived from auth context.

9. CM Query API

Endpoints:
- GET /api/cm/vendors/{vendorId}/findings
- GET /api/cm/vendors/{vendorId}/score

Flow:
- Auth resolves tenant
- Feature gate checks CM
- Query scoped by tenant_id
- Read-only responses

10. UI Visibility Logic

Frontend:
- If features.cm = true → show CM UI
- Else → CM UI hidden completely

11. Super Admin Flow

When CM is enabled:
- Update tenant.cm_enabled = true
- Optional onboarding job runs
- Ingestion automatically begins
- UI access unlocked

12. Why This Architecture Works

- Clear tenant isolation
- Simple feature gating
- Supports tiered pricing
- Low operational risk
- Future-proof for CCM

13. Anti-Patterns to Avoid

- Passing tenant_id from frontend
- CM checks only in UI
- Mixing CM logic into core services
- One-off per-tenant pipelines

Summary:
CM is implemented as a globally running, event-driven system with strict tenant-level activation, enforced at ingestion, processing, storage, and API layers.

