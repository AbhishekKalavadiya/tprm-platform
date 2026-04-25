# TPRM Tool — Product Improvement Roadmap

> **Last updated:** 2026-04-19
> **Status tracking:** ✅ Done | 🔄 In Progress | ⏳ Planned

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

| Priority | Item | Status |
|----------|------|--------|
| 1 | #9 UX Polish | ✅ Done |
| 2 | #10 Data Quality & Integrity | ✅ Done |
| 3 | #1 Reporting & Analytics | ⏳ Planned |
| 4 | #2 Multi-Document LLM | ⏳ Planned |
| 5 | #3 Vendor Portal | ⏳ Planned |
| 6 | #4 Assessment Intelligence | ⏳ Planned |
| 7 | #5 Bulk Operations | ⏳ Planned |
| 8 | #7 Workflow Improvements | ⏳ Planned |
| 9 | #6 CM Connector Expansion | ⏳ Planned |
| 10 | #8 API & Integration | ⏳ Planned |
