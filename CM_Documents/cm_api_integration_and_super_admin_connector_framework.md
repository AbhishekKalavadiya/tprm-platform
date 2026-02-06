# Continuous Monitoring (CM)
# API Integration Framework & Super Admin Connector Management

## Document Purpose
This document defines how **external APIs and data sources** integrate with the **Continuous Monitoring (CM) platform**, and how a **Super Admin dashboard** can be used to onboard, approve, configure, and manage those integrations without code changes.

The goal is to enable:
- Plug-and-play CM data sources
- Centralized approval & governance
- Tenant-safe execution
- Cost and rate-limit control

---

## 1. High-Level Concept

CM uses a **Connector-Based Integration Model**.

Each external data source (CT logs, DNS, threat intel, breach intel, etc.) is implemented as a **Connector**, not hard-coded logic.

```
External API / Feed
        ↓
Connector Definition (metadata + config)
        ↓
Connector Runtime (ingestion service)
        ↓
CM Event Bus → Processing Pipeline
```

The **Super Admin Dashboard** controls which connectors are:
- Added
- Configured
- Approved
- Enabled per tenant

---

## 2. Connector Architecture (Code-Level)

### 2.1 Connector Types

| Type | Description | Example |
|----|------------|--------|
| Pull API | Periodic REST API polling | Passive DNS, Exposure APIs |
| Stream | Continuous feed / webhook | CT logs |
| Scraper | Public endpoint fetch | Ransomware blogs |
| File Feed | CSV / JSON drop | Threat intel dumps |

---

### 2.2 Connector Definition (Canonical Model)

Each connector is defined declaratively.

```json
{
  "connector_id": "passive_dns_v1",
  "name": "Passive DNS Provider",
  "type": "PULL_API",
  "base_url": "https://api.provider.com",
  "auth_type": "API_KEY",
  "required_fields": [
    "api_key",
    "rate_limit_per_min",
    "poll_interval"
  ],
  "supports_tiers": ["growth", "enterprise"],
  "output_schema": "raw.signal.event",
  "status": "DRAFT"
}
```

This definition is stored in a **Connector Registry DB**.

---

## 3. Super Admin Dashboard – Connector Lifecycle

### 3.1 Connector Lifecycle States

```
DRAFT → CONFIGURED → APPROVED → ACTIVE → DISABLED
```

- **DRAFT** – Connector metadata added
- **CONFIGURED** – Required fields provided
- **APPROVED** – Security & legal approved
- **ACTIVE** – Available for tenant use
- **DISABLED** – Temporarily or permanently off

---

### 3.2 Super Admin Actions

From the dashboard, Super Admin can:
- Add new connector (API URL + schema)
- Define required fields (API key, headers, params)
- Validate configuration (test connection)
- Approve connector for production use
- Control which CM tiers can use it

No code deployment is required for these actions.

---

## 4. Connector Configuration (Field-Level)

### 4.1 Supported Authentication Types

- API Key (header / query)
- OAuth2 (client credentials)
- Basic Auth
- No Auth (public feeds)

### 4.2 Example Configuration UI Fields

| Field | Type | Required |
|----|----|----|
| Base URL | String | Yes |
| Auth Type | Enum | Yes |
| API Key | Secret | Conditional |
| Headers | Key-Value | Optional |
| Query Params | Key-Value | Optional |
| Poll Interval | Integer (min) | Yes |
| Rate Limit | Integer | Yes |
| Timeout | Integer | Optional |

Secrets are stored in a **secure vault** (not DB).

---

## 5. Tenant-Level Connector Enablement

Even if a connector is ACTIVE globally, it runs only if:

```
connector.enabled = true
AND
connector.allowed_tiers includes tenant.cm_tier
AND
tenant.cm_enabled = true
```

Tenant configuration example:

```json
{
  "tenant_id": "t-123",
  "enabled_connectors": [
    "ct_logs",
    "passive_dns_v1"
  ]
}
```

---

## 6. Connector Runtime Execution

### 6.1 Execution Flow

1. Scheduler selects ACTIVE connectors
2. Checks tenant eligibility
3. Executes connector logic
4. Normalizes raw response
5. Emits `raw.signal.event`

All emitted events include:
- tenant_id
- connector_id
- confidence score
- timestamp

---

## 7. API Contract Between Connector & CM Core

### 7.1 Raw Signal Event Schema

```json
{
  "event_id": "uuid",
  "tenant_id": "t-123",
  "connector_id": "passive_dns_v1",
  "event_type": "DNS_CHANGE",
  "payload": { },
  "confidence": 0.8,
  "observed_at": "2026-01-14T10:00:00Z"
}
```

This ensures **loose coupling** between connectors and CM logic.

---

## 8. Validation & Approval Flow

Before approval, the system enforces:
- Connectivity test (ping endpoint)
- Schema validation (payload mapping)
- Rate-limit sanity check
- Security review checklist

Approval is recorded with:
- approver
- timestamp
- notes

---

## 9. Error Handling & Observability

Each connector tracks:
- Last successful run
- Error count
- Rate-limit hits
- Cost attribution

Failures:
- Do not block other connectors
- Trigger admin alerts
- Auto-disable on repeated failure (optional)

---

## 10. Why This Design Works

- New data sources added without code
- Super Admin retains full control
- Tenants are isolated
- Costs are predictable
- Connectors can be sold per tier

---

## 11. Security & Governance

- Secrets stored in vault
- Least-privilege access
- Audit log for all connector changes
- Legal review before approval

---

## 12. Summary

This connector-based integration framework allows CM to scale data sources safely and dynamically, while giving Super Admins full visibility and control over how and when external APIs are connected and used.

It supports standalone CM, tier-based pricing, and enterprise governance without engineering bottlenecks.

