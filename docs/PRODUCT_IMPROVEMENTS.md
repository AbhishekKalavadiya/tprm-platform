# TPRM Tool — Product Improvement Roadmap

> **Last updated:** 2026-04-29
> **Status tracking:** ✅ Done | 🔄 In Progress | ⏳ Planned

---

## Platform Differentiators

> These are not improvements — they are **strategic differentiators** that separate Igris TPRM
> from every other GRC/TPRM platform (OneTrust, Prevalent, Vanta, SecurityScorecard, BitSight, Whistic).

### D1. Evidence-First Risk Intelligence ⏳

**Core Insight:** Every TPRM platform either takes the vendor's word for it (questionnaire answers)
or looks at the outside (external scans). Nobody actually **reads, parses, and validates the evidence**
at scale. Igris already has the pipeline — 7-layer sanitization, BM25 retrieval, LLM validation.
This differentiator pushes it from "validate SOC 2 answers" to "full document intelligence."

**What we already have:**
- Document parser (PDF/DOCX) with metadata extraction
- 7-layer PII sanitization pipeline (deny-list → regex → NER → fuzzy → merge → verify)
- BM25 retrieval with SOC-domain synonym expansion and section-aware boosting
- 2-pass LLM validation with rate limiting, budgets, and retry logic
- Suggestion generation tied to assessment questions

**What to build:**

#### Phase 1 — Deep Document Extraction
- **Structured finding extraction**: Upload a SOC 2 Type II → engine returns structured data:
  - Control objectives tested and their results (no exceptions / exceptions noted)
  - Management responses to exceptions
  - Complementary User Entity Controls (CUECs)
  - Subservice organizations and their carve-in/carve-out status
  - Audit period, auditor firm, opinion type (unqualified/qualified/adverse)
- **Pen test report parsing**: Extract vulnerabilities by severity (Critical/High/Medium/Low),
  remediation status, retesting results, scope of engagement
- **Policy document analysis**: Parse security policies, BCP/DR plans, incident response plans —
  extract what the policy actually commits to (encryption standards, retention periods,
  access review frequency, backup RPO/RTO)

#### Phase 2 — Contradiction Detection (the killer feature)
- Cross-reference vendor questionnaire answers against uploaded evidence:
  - Vendor says "we encrypt all data at rest" → SOC 2 report has exception for legacy database
  - Vendor says "annual pen tests" → pen test report is 18 months old
  - Vendor says "24-hour incident response" → IR policy says "within 72 hours"
  - Vendor says "SOC 2 Type II certified" → uploaded report is Type I, or audit period ended 14 months ago
- Output: **Contradiction Report** with severity ratings, exact quotes from both sources,
  and suggested follow-up questions for the vendor
- Surface contradictions in the UI as red flags on the vendor's risk profile

#### Phase 3 — Evidence Scoring & Confidence
- Each vendor gets an **Evidence Confidence Score** (0-100) separate from risk score:
  - High confidence: multiple recent documents, no contradictions, all claims backed by evidence
  - Medium confidence: some evidence gaps, minor date staleness
  - Low confidence: major contradictions, missing key documents, stale evidence
- Evidence score factors into the overall risk calculation as a weight multiplier
- Dashboard widget: "Vendors with low evidence confidence" — prioritize for reassessment

#### Phase 4 — Evidence Timeline & Drift Detection
- Track document versions over time — new SOC 2 uploaded? Diff against previous:
  - New exceptions that didn't exist before
  - Controls that were tested last year but dropped from scope
  - Subservice organizations added or removed
- Alert: "Vendor X's latest SOC 2 has 3 new exceptions compared to last year"
- Evidence freshness tracking — auto-flag when key documents approach expiry
  (SOC 2 > 12 months, pen test > 12 months, ISO cert > 3 years)

**Why it's a moat:**
- Requires the full parsing → sanitization → retrieval → LLM pipeline (competitors start from zero)
- The more documents processed, the better extraction models get (data flywheel)
- Contradiction detection is genuinely novel — no TPRM platform does this today
- Directly addresses the #1 buyer complaint: "we can't trust questionnaire answers"

**Tagline:** *"We don't ask vendors if they're secure. We read the proof."*

---

### D2. Vendor Trust Passport (Network Effect) ⏳

**Core Insight:** Vendors are drowning — a mid-size SaaS company fills out 200+ security
questionnaires per year. Every buyer asks the same questions differently. Massive waste on both sides.

**What to build:**
- **Vendor-side portal**: Vendors complete ONE comprehensive assessment, upload evidence ONCE
- **AI-validated passport**: Igris validates and scores the evidence using the D1 pipeline
- **Shareable trust profile**: Vendors share their passport with any buyer on the platform —
  buyers get pre-validated, evidence-backed assessments instantly instead of waiting weeks
- **Continuous updates**: When a vendor uploads a new SOC 2 or pen test, their passport
  auto-updates and all subscribing buyers get notified of material changes
- **Privacy controls**: Vendors choose what to share (full report vs. summary vs. score only)

**Why it's a moat:**
- Network effect — once 500 vendors have trust passports, buyers come for instant assessments;
  once buyers come, more vendors create passports
- Reduces vendor assessment time from weeks → hours
- Vendor acquisition channel: vendors sign up to avoid filling out 200 questionnaires/year

**Growth strategy:** Start with existing buyers' vendors — auto-invite them to create passports.

---

### D3. Continuous Evidence Validation ⏳

**Core Insight:** External scanning (BitSight/SecurityScorecard) tells you about the perimeter.
Questionnaires tell you about a point in time. Neither tells you if the vendor is actually
maintaining their controls *right now*.

**What to build:**
- **Compliance tool integration**: Connect vendor's Vanta/Drata/Sprinto/Thoropass —
  continuously pull control status, not just a point-in-time snapshot
- **Auto-revalidation triggers**: Certificates expire → re-request evidence; policy updated →
  re-parse and re-score; new breach disclosed → re-assess affected controls
- **Drift detection**: "Vendor was compliant 6 months ago, but 3 controls have degraded since"
- **Living risk score**: Risk score updates continuously based on evidence state,
  not just when someone manually runs a reassessment

**Why it's a moat:**
- Requires integration depth + AI validation working together
- Surface-level monitoring (SSL checks, DNS) is commoditized; evidence-level monitoring is not
- Pairs naturally with D1 (evidence parsing) and D2 (vendor portal for push-based updates)

---

## High-Impact Improvements

### 1. Reporting & Analytics ⏳
- Risk heatmap visualization (impact × likelihood 5×5 matrix)
- Vendor risk trend charts (score over time using CMScoreHistory)
- Executive summary PDF export — one-page vendor risk posture for board/management
- Assessment completion analytics — cycle time, bottleneck identification
- Compliance coverage dashboard — controls validated vs gaps

### 2. Multi-Document Type Support for LLM Validation ⏳
- ISO 27001 certificates / Statement of Applicability
- PCI DSS AOC / ROC
- HIPAA assessments
- Custom vendor policies (security policy, BCP/DR plan)
- Auto-detect document type from content
- Adjust prompts, schemas, and UI to support document types beyond SOC 2

### 3. Vendor Portal Improvements ⏳
- Progress tracker — visual stepper showing assessment progress
- Document upload center — centralized place for certifications, SOC reports, policies
- Risk response dashboard — see all open risks, respond inline, upload evidence
- Real-time notifications — browser push notifications for new assessments/risks

### 4. Assessment Intelligence ⏳
- Auto-scoring — automatically score vendor responses based on LLM analysis
- Cross-assessment comparison — diff two assessments to show what changed
- Risk prediction — flag vendors likely to have issues based on historical patterns
- Smart questionnaire selection — auto-pick template based on vendor tier/industry

---

## Medium-Impact Improvements

### 5. Bulk Operations 🔄
- Bulk send assessments to multiple vendors
- Bulk approve/reject risks
- ~~Bulk vendor import from CSV/Excel~~ ✅ Done
- Bulk reassessment scheduling

### 6. CM Connector Expansion ⏳
- Shodan/Censys — exposed services and ports
- Have I Been Pwned — breach database
- SecurityScorecard/BitSight API — industry-standard scoring
- VirusTotal — malware/phishing domain checking
- WHOIS changes — domain ownership monitoring

### 7. Workflow Improvements 🔄
- Risk exception workflow — formal process for accepting risks with expiry dates
- Delegation — let users delegate review/approval during absence
- Comment @mentions — tag users in risk/assessment comments
- ~~Kanban board view — vendor pipeline workflow~~ ✅ Done
- Kanban board view — for risk remediation tracking

### 8. API & Integration ⏳
- Public REST API with API key auth for external systems
- SSO integration (SAML/OIDC) for enterprise customers
- Slack/Teams integration — notifications in team channels
- Calendar integration — SLA deadlines in Google/Outlook calendar

---

## Quick Wins

### 9. UX Polish ✅
- [x] Dark mode — global CSS overrides + Layout/Dashboard/PageHeader fixes + Chart.js theme sync
- [x] Keyboard shortcuts — G+D dashboard, G+V vendors, G+R risks, G+A assessments, G+Q questionnaires, G+S settings, G+U users
- [x] Global search (Cmd+K) — command palette searching vendors, risks, assessments + page navigation
- [x] Recent activity feed on dashboard — shows latest platform actions with links
- [ ] Inline editing for risk fields (deferred)

### 10. Data Quality & Integrity ✅
- [x] Super admin auth — removed dead stub, using proper `superAdmin` middleware
- [x] CM Feature Gate — new `CMFeatureGate.js` middleware blocks CM routes for non-CM tenants
- [x] Rate limiting on auth endpoints — 10 logins/15min, 5 registrations/hour per IP
- [ ] Input validation hardening — consistent Joi/Zod across all routes (deferred)

---

## Implementation Order

| Priority | Item | Type | Status |
|----------|------|------|--------|
| 1 | #9 UX Polish | Improvement | ✅ Done |
| 2 | #10 Data Quality & Integrity | Improvement | ✅ Done |
| 3 | **D1 Evidence-First Intelligence** | **Differentiator** | ⏳ Planned |
| 4 | #2 Multi-Document LLM | Improvement | ⏳ Planned |
| 5 | #1 Reporting & Analytics | Improvement | ⏳ Planned |
| 6 | **D2 Vendor Trust Passport** | **Differentiator** | ⏳ Planned |
| 7 | #4 Assessment Intelligence | Improvement | ⏳ Planned |
| 8 | #3 Vendor Portal | Improvement | ⏳ Planned |
| 9 | **D3 Continuous Evidence Validation** | **Differentiator** | ⏳ Planned |
| 10 | #5 Bulk Operations | Improvement | ⏳ Planned |
| 11 | #7 Workflow Improvements | Improvement | ⏳ Planned |
| 12 | #6 CM Connector Expansion | Improvement | ⏳ Planned |
| 13 | #8 API & Integration | Improvement | ⏳ Planned |
