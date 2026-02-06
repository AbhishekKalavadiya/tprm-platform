SEQUENCE DIAGRAM: Continuous Monitoring (Event → Finding → Score → Alert)

Actors / Lifelines:
- External Feed
- Ingestion Service
- Event Bus
- Normalization Service
- Evidence Store
- Finding Engine
- Risk Scoring Engine
- Alerting Service
- CM Query API
- UI / Webhook Receiver

Textual UML / Sequence Flow:

External Feed
    |
    | 1. Security signal detected (e.g., expired cert, new exposure)
    v
Ingestion Service
    |
    |-- Check: Is CM enabled for tenant?
    |   - NO → Drop event
    |   - YES → Continue
    |
    | 2. Publish raw event
    v
Event Bus (topic: raw.signal.event)
    |
    v
Normalization Service
    |
    |-- Check: Is CM enabled for tenant?
    |   - NO → Drop event
    |   - YES → Continue
    |
    | 3. Normalize + enrich event (asset, vendor, ASN, geo)
    | 4. Store immutable raw evidence
    v
Evidence Store
    |
    v
Finding Engine
    |
    | 5. Apply deterministic rules
    |-- Duplicate finding?
    |   - YES → Update last_seen only
    |   - NO  → Create new finding
    |
    | 6. Emit finding event
    v
Event Bus (topic: security.finding.created)
    |
    v
Risk Scoring Engine
    |
    | 7. Recalculate vendor risk score
    |-- Material score change?
    |   - NO → Persist score only
    |   - YES → Continue
    |
    | 8. Emit score update
    v
Event Bus (topic: risk.score.updated)
    |
    v
Alerting Service
    |
    |-- Alert policy check (severity, delta, tier)
    |   - FAIL → No alert
    |   - PASS → Dispatch alert
    |
    | 9. Send alert (Email / Webhook / SIEM)
    v
UI / Webhook Receiver
    |
    v
CM Query API
    |
    | 10. Serve findings, scores, and evidence to UI
    v
UI Dashboard

Key Principles:
- Every message carries tenant_id
- CM is enforced by feature flag at every stage
- Raw events never directly change scores
- Findings are the only scoring inputs
- Alerts fire only on material impact

