# Continuous Monitoring (CM)
# Connector SDK & Developer Template

## Purpose
This document defines a **standard SDK / template** for building CM connectors so that new data sources can be added consistently, safely, and with minimal effort.

The SDK ensures:
- Uniform event output
- Tenant awareness
- Rate-limit & cost control
- Easy onboarding via Super Admin UI

---

## 1. Connector Responsibilities

Each connector must:
- Authenticate to an external source
- Fetch or receive data
- Normalize data to CM format
- Emit `raw.signal.event`
- Handle errors gracefully

Connectors must NOT:
- Apply business logic
- Create findings
- Modify scores

---

## 2. Standard Connector Interface

### Pseudo Interface (Language-Agnostic)

```
interface CMConnector {
  initialize(config)
  validateConnection()
  fetchData(context)
  transform(rawData)
  emit(events)
}
```

---

## 3. Connector Configuration Object

```json
{
  "tenant_id": "t-123",
  "connector_id": "passive_dns_v1",
  "auth": {
    "type": "API_KEY",
    "api_key": "***"
  },
  "rate_limit": 60,
  "poll_interval": 15,
  "tier": "growth"
}
```

This object is injected at runtime.

---

## 4. Connector Execution Lifecycle

1. Load configuration
2. Validate tenant eligibility
3. Validate connection (on enable)
4. Fetch data
5. Transform to canonical format
6. Emit events
7. Record metrics

---

## 5. Canonical Event Output (Required)

```json
{
  "event_id": "uuid",
  "tenant_id": "t-123",
  "connector_id": "passive_dns_v1",
  "event_type": "EXTERNAL_SIGNAL",
  "payload": { },
  "confidence": 0.85,
  "observed_at": "2026-01-14T10:00:00Z"
}
```

---

## 6. Error Handling Standards

| Scenario | Expected Behavior |
|-------|------------------|
| Auth failure | Mark connector unhealthy, retry with backoff |
| Rate limit hit | Pause execution, resume later |
| Partial data | Emit events with reduced confidence |
| API failure | Do not block other connectors |

---

## 7. Rate Limiting & Cost Controls

- Global rate limit per connector
- Per-tenant execution caps
- Tier-based execution depth

Connectors must respect limits provided in config.

---

## 8. Observability Hooks

Each connector must emit metrics:
- Execution time
- Events emitted
- Errors
- API calls made

These feed the Super Admin health dashboard.

---

## 9. Example Connector Skeleton (Pseudo-Code)

```python
class PassiveDNSConnector(CMConnector):
    def initialize(self, config):
        self.api_key = config.auth.api_key

    def validateConnection(self):
        return self.ping()

    def fetchData(self, context):
        return call_api(context.domains)

    def transform(self, raw):
        return normalize(raw)

    def emit(self, events):
        publish(events)
```

---

## 10. Security Requirements

- Secrets never logged
- Secrets stored in vault
- Least-privilege API access
- Connector code reviewed before approval

---

## 11. Versioning & Upgrades

- Connector versions are immutable
- New versions require re-approval
- Rollback supported

---

## 12. Summary

This SDK and template standardize how CM integrates external data sources, enabling rapid expansion of intelligence feeds while maintaining security, cost control, and architectural consistency.

