# Super Admin UI Wireframe – CM Connector Management

## Purpose
This document describes the **Super Admin dashboard UI** for managing Continuous Monitoring (CM) connectors, including adding new APIs, configuring required fields, approving connectors, and controlling availability per tenant and pricing tier.

This is a **functional wireframe description** (UI/UX + behavior), suitable for designers and frontend/backend engineers.

---

## 1. Super Admin Navigation Structure

```
Super Admin Dashboard
├── Tenants
├── Users & Roles
├── Billing & Plans
├── CM Management
│   ├── Connectors
│   ├── Connector Requests
│   ├── Execution Health
│   └── Audit Logs
└── System Settings
```

CM Connectors are **only visible to Super Admins**.

---

## 2. CM Connectors – Main Listing Screen

### Screen: "CM → Connectors"

**Purpose:** View and manage all external data source integrations.

### Table Columns
| Column | Description |
|------|-------------|
| Connector Name | Human-readable name |
| Type | Pull API / Stream / Scraper / File Feed |
| Status | Draft / Configured / Approved / Active / Disabled |
| Supported Tiers | Starter / Growth / Enterprise |
| Last Run | Timestamp |
| Health | Healthy / Warning / Failed |
| Actions | View / Edit / Approve / Disable |

### Actions
- ➕ Add Connector
- 🔍 View Details
- ✏️ Edit Configuration
- ✅ Approve
- ⛔ Disable

---

## 3. Add Connector – Step-by-Step Flow

### Step 1: Connector Metadata

Fields:
- Connector Name
- Description
- Connector Type (Dropdown)
- Base API URL
- Default Poll Interval
- Default Rate Limit

Button: **Next**

---

### Step 2: Authentication Configuration

Fields (dynamic based on auth type):
- Auth Type (None / API Key / OAuth2 / Basic)
- API Key (secret input)
- Header Name (if applicable)
- OAuth Client ID / Secret

Button: **Next**

---

### Step 3: Required Fields Definition

Admin defines what fields are mandatory for this connector.

Example fields:
- Domain
- IP Address
- Start Time
- End Time

Each field includes:
- Field name
- Data type
- Required (Yes/No)
- Validation rule

Button: **Next**

---

### Step 4: Output Mapping

Map API response → CM canonical schema (`raw.signal.event`).

Fields:
- Event type mapping
- Payload extraction rules
- Confidence scoring rule

Button: **Test Connection**

---

### Step 5: Review & Save

Summary view:
- All configuration values
- Validation results

Buttons:
- Save as Draft
- Submit for Approval

---

## 4. Connector Approval Screen

### Screen: "Connector Requests"

Displays connectors awaiting approval.

Approval Checklist:
- Connectivity test passed
- Schema validation passed
- Rate limit acceptable
- Legal & security notes attached

Actions:
- Approve
- Reject (with reason)

Approval metadata saved:
- Approved by
- Approved at
- Notes

---

## 5. Connector Detail View

Tabs:
- Overview
- Configuration
- Tenants Enabled
- Execution Logs
- Cost & Usage
- Audit Trail

Admins can:
- Enable/disable connector globally
- Restrict to specific CM tiers
- View per-tenant usage

---

## 6. Execution Health Dashboard

Metrics shown:
- Last successful run
- Error rate
- Rate-limit hits
- Avg execution time

Color-coded health indicators:
- Green: Healthy
- Yellow: Degraded
- Red: Failed

---

## 7. Audit & Governance

Every change is logged:
- Who changed what
- When
- Old value → new value

This supports enterprise compliance and internal audits.

---

## 8. UX Principles

- No-code connector onboarding
- Progressive disclosure (advanced fields hidden by default)
- Safe defaults
- Strong validation before approval

---

## Summary

This Super Admin UI enables centralized, governed, and scalable management of CM integrations, ensuring security, cost control, and rapid extensibility without engineering bottlenecks.

