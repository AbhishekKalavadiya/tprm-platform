# Tenant-Facing UI – Connector Enablement (Continuous Monitoring)

## Purpose
This document defines the **tenant-facing user interface and behavior** for enabling and managing **approved CM connectors** within a tenant account.

It assumes:
- Connectors are **globally defined and approved** by Super Admin
- Tenants can only **enable / disable** connectors made available to their plan (tier)
- Tenants **cannot create or modify connectors**

This UI is designed for **Tenant Admins and Security Owners**.

---

## 1. Tenant Navigation Placement

```
Tenant Dashboard
├── Overview
├── Vendors
├── Findings
├── Alerts
├── Reports
├── Settings
│   ├── Users & Roles
│   ├── CM Settings
│   │   ├── Connectors   ← THIS SCREEN
│   │   └── Alert Policies
└── Help
```

CM Connectors are visible **only if CM is enabled for the tenant**.

---

## 2. CM Connectors – Tenant Listing Screen

### Screen: "Settings → CM → Connectors"

**Purpose:** Allow tenants to enable approved connectors for their account.

### Table Columns

| Column | Description |
|------|-------------|
| Connector Name | Read-only name |
| Description | What data the connector provides |
| Data Category | DNS / Exposure / Breach / Malware |
| Availability | Enabled / Disabled |
| Plan Access | Included / Upgrade Required |
| Last Sync | Timestamp |
| Status | Healthy / Degraded / Error |
| Action | Enable / Disable |

---

## 3. Connector Availability Logic

A connector appears in the list if:

```
connector.status == ACTIVE
AND
tenant.cm_enabled == true
```

Action availability:

| Condition | UI Behavior |
|--------|-------------|
| Tenant tier allows connector | Enable toggle active |
| Connector not in tenant tier | Show "Upgrade required" |
| Connector disabled globally | Hidden |

Tenants cannot see Draft / Pending connectors.

---

## 4. Enable Connector – Confirmation Flow

### Action: Enable Connector

When tenant clicks **Enable**:

**Step 1 – Summary Modal**
- Connector name & description
- Data types collected
- Sync frequency
- Impact note ("May increase alert volume")

Buttons:
- Confirm Enable
- Cancel

---

### Step 2 – Tenant Configuration (If Required)

If the connector requires tenant-specific inputs:

Example fields:
- Domains to monitor
- IP ranges
- Region filters

Fields are dynamically generated based on connector definition.

Secrets are masked and stored securely.

---

### Step 3 – Validation

System runs:
- Config validation
- Credential verification (if applicable)

Success → Connector enabled
Failure → Inline error message

---

## 5. Disable Connector Flow

When tenant clicks **Disable**:

Warning modal:
- "Disabling will stop new data ingestion"
- Historical data remains available

Buttons:
- Disable
- Cancel

---

## 6. Connector Detail Drawer (Read-Only)

Clicking a connector name opens a side drawer:

Tabs:
- Overview (what it does)
- Data Types
- Sync Schedule
- Health & Errors
- Usage Impact

Tenants cannot edit connector definitions.

---

## 7. Health & Error Visibility

Tenants see limited health signals:
- Last successful sync
- Partial failure notice
- Temporary degradation banner

They do NOT see:
- Raw API errors
- Provider credentials

---

## 8. Permissions & RBAC

| Role | Access |
|----|-------|
| Tenant Admin | Enable / Disable connectors |
| Security Owner | Enable / Disable connectors |
| Viewer | Read-only |

RBAC enforced server-side.

---

## 9. API Interaction (Behind the UI)

### Enable Connector

```
POST /api/internal/cm/tenant-connectors
```

### Disable Connector

```
DELETE /api/internal/cm/tenant-connectors/{id}
```

UI never calls Super Admin APIs.

---

## 10. UX Principles

- Minimal choices
- Clear impact explanation
- Safe defaults
- No technical jargon

---

## 11. Common Anti-Patterns (Avoid)

❌ Tenant-defined API URLs
❌ Tenant-visible secrets
❌ Editable schemas
❌ No confirmation on enable

---

## 12. Summary

The tenant-facing connector UI provides **controlled flexibility**:
- Tenants choose what to enable
- Platform controls what is possible
- Security, cost, and governance are preserved

This design supports standalone CM, tier-based pricing, and enterprise trust.

