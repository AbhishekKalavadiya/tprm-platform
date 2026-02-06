# CM Connector Management – REST APIs & Database Schema

## Important Design Clarification (Read First)

**Connectors are GLOBAL objects, not tenant-owned.**

Tenants do **not** create connectors.
Tenants only **enable or use approved connectors**.

This separation is critical for:
- Security governance
- Legal approval
- Cost control
- Consistent behavior across tenants

### Ownership Model

| Layer | Scope | Who Manages |
|-----|------|------------|
| Connector Definition | Global | Super Admin |
| Connector Approval | Global | Super Admin |
| Connector Enablement | Per Tenant | System / Plan Logic |
| Secrets / Config | Per Tenant | Encrypted Vault |

---

## 1. REST API DESIGN – Connector Management (Super Admin Only)

Base path:
```
/api/admin/cm/connectors
```

All APIs below require:
- Super Admin role
- Platform scope (not tenant-scoped)

---

### 1.1 Create Connector (Draft)

**POST** `/api/admin/cm/connectors`

```json
{
  "name": "Passive DNS Provider",
  "connector_key": "passive_dns_v1",
  "type": "PULL_API",
  "base_url": "https://api.provider.com",
  "auth_type": "API_KEY",
  "supported_tiers": ["growth", "enterprise"]
}
```

Response:
```json
{ "connector_id": "uuid", "status": "DRAFT" }
```

---

### 1.2 Update Connector Configuration

**PUT** `/api/admin/cm/connectors/{connector_id}`

Used to define:
- Required fields
- Headers
- Rate limits
- Polling rules

---

### 1.3 Validate Connector (Test Connection)

**POST** `/api/admin/cm/connectors/{connector_id}/validate`

Runs:
- Auth test
- Endpoint reachability
- Schema validation

---

### 1.4 Submit Connector for Approval

**POST** `/api/admin/cm/connectors/{connector_id}/submit`

Moves status:
```
DRAFT → CONFIGURED
```

---

### 1.5 Approve / Reject Connector

**POST** `/api/admin/cm/connectors/{connector_id}/approve`

```json
{ "decision": "APPROVE", "notes": "Legal approved" }
```

Moves status:
```
CONFIGURED → APPROVED
```

---

### 1.6 Activate / Disable Connector

**POST** `/api/admin/cm/connectors/{connector_id}/activate`
**POST** `/api/admin/cm/connectors/{connector_id}/disable`

---

### 1.7 List All Connectors

**GET** `/api/admin/cm/connectors`

Filters:
- status
- type
- tier

---

## 2. REST API – Tenant Connector Enablement (System-Level)

Base path:
```
/api/internal/cm/tenant-connectors
```

Not exposed to customers directly.

---

### 2.1 Enable Connector for Tenant

**POST** `/api/internal/cm/tenant-connectors`

```json
{
  "tenant_id": "t-123",
  "connector_id": "passive_dns_v1"
}
```

System checks:
- tenant.cm_enabled == true
- tenant.cm_tier ∈ connector.supported_tiers
- connector.status == ACTIVE

---

### 2.2 Disable Connector for Tenant

**DELETE** `/api/internal/cm/tenant-connectors/{id}`

---

## 3. REST API – Connector Runtime (Internal)

Used by ingestion services only.

**GET** `/api/internal/cm/connectors/active`

Returns:
- ACTIVE connectors
- Eligible tenants
- Execution config

---

## 4. DATABASE SCHEMA

---

### 4.1 `cm_connectors` (GLOBAL)

```sql
cm_connectors (
  connector_id UUID PRIMARY KEY,
  connector_key TEXT UNIQUE,
  name TEXT,
  type TEXT,
  base_url TEXT,
  auth_type TEXT,
  supported_tiers TEXT[],
  status TEXT, -- DRAFT | CONFIGURED | APPROVED | ACTIVE | DISABLED
  created_at TIMESTAMP,
  updated_at TIMESTAMP
)
```

---

### 4.2 `cm_connector_fields` (GLOBAL)

Defines required fields for a connector.

```sql
cm_connector_fields (
  field_id UUID PRIMARY KEY,
  connector_id UUID,
  field_name TEXT,
  field_type TEXT,
  required BOOLEAN,
  validation_rule TEXT
)
```

---

### 4.3 `cm_connector_approvals` (GLOBAL)

```sql
cm_connector_approvals (
  approval_id UUID PRIMARY KEY,
  connector_id UUID,
  decision TEXT, -- APPROVED / REJECTED
  approved_by UUID,
  notes TEXT,
  approved_at TIMESTAMP
)
```

---

### 4.4 `cm_tenant_connectors` (TENANT-SCOPED)

Maps which tenants use which connectors.

```sql
cm_tenant_connectors (
  id UUID PRIMARY KEY,
  tenant_id UUID,
  connector_id UUID,
  enabled BOOLEAN,
  created_at TIMESTAMP
)
```

---

### 4.5 `cm_connector_secrets` (TENANT-SCOPED)

Stored in encrypted vault, not plain DB.

```sql
cm_connector_secrets (
  tenant_id UUID,
  connector_id UUID,
  secret_ref TEXT
)
```

---

### 4.6 `cm_connector_runs` (OBSERVABILITY)

```sql
cm_connector_runs (
  run_id UUID PRIMARY KEY,
  connector_id UUID,
  tenant_id UUID,
  status TEXT,
  error_message TEXT,
  started_at TIMESTAMP,
  completed_at TIMESTAMP
)
```

---

## 5. WHY THIS IS NOT PER-TENANT

| Reason | Explanation |
|------|-------------|
| Security | Prevent tenants adding unsafe APIs |
| Legal | Central approval required |
| Cost | Prevent uncontrolled API usage |
| Consistency | Same behavior across tenants |
| GTM | Tier-based gating |

Tenants **consume connectors**, they do not define them.

---

## 6. EXECUTIVE SUMMARY

- Connectors are **platform-level assets**
- Approval & governance are **global**
- Usage & secrets are **tenant-scoped**
- REST APIs cleanly separate concerns

This design scales safely from startup to enterprise.

