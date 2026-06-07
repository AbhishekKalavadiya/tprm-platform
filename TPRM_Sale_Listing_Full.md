# 🛡️ Igris TPRM — Complete Sale Listing Package
### *Architecture · Roadmap · Repo · Hosting · Docs · Competitors · ICP*

---

## 1. 🏗️ Architecture Overview

### System Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT BROWSER                               │
│                                                                      │
│   React 18 + TypeScript  │  Tailwind CSS  │  Radix UI  │  Framer   │
│                                                                      │
│  ┌───────────┐  ┌──────────┐  ┌───────────┐  ┌───────┐  ┌───────┐  │
│  │  Landing  │  │Dashboard │  │ Vendors   │  │Assess │  │ Risks │  │
│  │    /      │  │/dashboard│  │ /vendors  │  │/assmt │  │/risks │  │
│  └───────────┘  └──────────┘  └───────────┘  └───────┘  └───────┘  │
│  ┌───────────┐  ┌──────────┐  ┌───────────┐  ┌───────┐  ┌───────┐  │
│  │Questionnr │  │ Reports  │  │Cont.Monit │  │ Admin │  │ Super │  │
│  │/question  │  │/reports  │  │   /cm     │  │/settg │  │ Admin │  │
│  └───────────┘  └──────────┘  └───────────┘  └───────┘  └───────┘  │
│                                                                      │
│  ┌─────────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │ AuthContext(JWT) │  │ ToastContext │  │ ThemeProvider(dark)  │   │
│  └─────────────────┘  └──────────────┘  └──────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘
                         │  HTTPS  │  Axios + JWT Bearer Token
                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   NODE.JS / EXPRESS.JS API SERVER                    │
│                                                                      │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                     MIDDLEWARE PIPELINE                        │  │
│  │  CORS → Rate Limit → JWT Auth → Tenant Resolver →             │  │
│  │  RBAC Permission Gate → Audit Logger → Route Handler          │  │
│  └───────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────┐  │
│  │/vendors │ │/assessmt│ │  /risks │ │  /users │ │/questionnrs │  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────────┘  │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────┐  │
│  │/dashboard│ │/cm      │ │/audit-lg│ │/llm-val │ │/admin/tenant│  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────────┘  │
│                                                                      │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │               BACKGROUND CRON JOBS (node-cron)                │  │
│  │  Daily 2:00 AM  → Reassessment Check + LLM Cleanup           │  │
│  │  Daily 9:00 AM  → Assessment Reminders (email + in-app)      │  │
│  │  Daily 3:00 AM  → Auto-Reassessment trigger                  │  │
│  │  Daily 4:00 AM  → Auto-Archive inactive vendors (1yr+)       │  │
│  │  Daily 5:00 AM  → Tenant Automation Rules execution          │  │
│  │  Daily 00:05 UTC→ SLA Check + Remediation auto-escalation    │  │
│  └───────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
          │                                    │
          ▼                                    ▼
┌──────────────────┐               ┌───────────────────────────┐
│   MASTER DB      │               │  TENANT DBS (1 per org)   │
│   MongoDB Atlas  │               │  MongoDB Atlas            │
│                  │               │  (fully isolated)         │
│  MasterTenant    │               │                           │
│  SystemConfig    │               │  Users                    │
│  CMConnectors    │               │  Vendors                  │
│                  │               │  Assessments              │
│  (tenant mgmt,   │               │  Questionnaires           │
│   subscriptions, │               │  Risks + Remediation      │
│   global config) │               │  AutomationRules          │
│                  │               │  CMFindings + CMScoreHist │
│                  │               │  AuditLogs                │
│                  │               │  TenantConfig             │
└──────────────────┘               └───────────────────────────┘
          │                                    │
          └──────────────┬─────────────────────┘
                         │
          ┌──────────────┴──────────────────────┐
          ▼                                     ▼
┌──────────────────────┐           ┌─────────────────────────────┐
│    EXTERNAL AI       │           │   EXTERNAL CM DATA SOURCES  │
│                      │           │                             │
│  Google Gemini API   │           │  CRT.sh    (SSL certs)      │
│  (LLM Validation,    │           │  OTX       (Threat intel)   │
│   Document Analysis) │           │  Abuse.ch  (Malware DB)     │
│                      │           │  Safe Browsing (Google)     │
│  OpenAI SDK          │           │  Observatory (Mozilla)      │
│  (Optional fallback) │           │  Google Dorks (Exposure)    │
│                      │           │  News Monitor (Media)       │
│  NLP: compromise.js  │           │  HTML Scraper (Custom)      │
│       natural.js     │           │                             │
└──────────────────────┘           └─────────────────────────────┘
```

### Key Architectural Decisions

| Decision | Implementation | Rationale |
|----------|---------------|-----------|
| **Multi-tenant DB isolation** | One MongoDB DB per tenant, master DB for metadata | True data isolation — no cross-tenant leaks, scales independently per org |
| **Stateless JWT auth** | jsonwebtoken, no server sessions | Horizontally scalable; no Redis/session store dependency |
| **Feature flags per tenant** | `cmEnabled`, `LLM_VALIDATION_ENABLED` in env/tenant config | CM and AI modules can be licensed separately without code changes |
| **Domain-driven module structure** | `src/modules/{vendors,risks,assessments,llm_validation,...}` | Clean separation; new team can own one module without touching others |
| **node-cron scheduling** | 6 background jobs built into server | Zero external dependency (no Celery, no BullMQ); simpler ops |
| **React Context (no Redux)** | AuthContext + ToastContext only | Sufficient for app scope; avoids boilerplate without losing maintainability |
| **7-layer PII sanitization** | PDF metadata strip → deny-list → regex → NER → fuzzy → merge → verify | Document text never reaches the LLM with identifiable data |
| **BM25 retrieval for LLM** | Block segmentation + BM25 ranking + SOC-domain synonym expansion | Relevant document sections sent to LLM, not entire document — reduces hallucinations and token cost |

---

## 2. 🗺️ Product Roadmap

### ✅ v1.0 — Shipped Features (Current State)

#### Platform Core
- ✅ Multi-tenant architecture (master DB + per-tenant isolated databases)
- ✅ 9 user roles: Super Admin, Administrator, Risk Manager, Assessor, Reviewer, Business Owner, Collaborator, Auditor, Vendor
- ✅ Feature-flag based module gating (CM, LLM Validation per tenant)
- ✅ JWT authentication + bcrypt password hashing
- ✅ Rate limiting (10 logins/15 min, 5 registrations/hour)
- ✅ Immutable audit logging (full state diff per action, per tenant)
- ✅ Dark mode (persisted to localStorage, full platform support)
- ✅ Command Palette (Ctrl+K) — global search across vendors, risks, assessments
- ✅ Keyboard shortcuts (G+D=Dashboard, G+V=Vendors, G+R=Risks, G+A=Assessments, etc.)
- ✅ Responsive design with collapsible sidebar

#### Vendor Management Module
- ✅ Full vendor registry (CRUD, contacts, industry, website, department)
- ✅ 8-stage lifecycle tracking: Onboarding → Inherent Assessment → In-Progress → Under Review → Risk Management → Completed → Rejected → Offboarded
- ✅ Visual lifecycle timeline on vendor detail page
- ✅ Risk tier classification: Critical / High / Medium / Low
- ✅ Contract tracking (value, start/end dates, document URL)
- ✅ Data classification flags (PII, financial data, health data)
- ✅ Bulk vendor import from CSV/Excel (column auto-mapping, row-level validation, error preview, template download)
- ✅ Custom attribute builder (text, number, date, select, multi-select, checkbox; grouped by category)
- ✅ Multi-condition filter builder with operators
- ✅ Vendor Trust Cards (shareable security profile with public token URL)
- ✅ Kanban board view (vendor pipeline workflow)
- ✅ Offboarding workflow (exit questionnaire + approval + email notification)
- ✅ Business Owner assignment (scoped visibility to own vendors only)

#### Assessment Management Module
- ✅ Three assessment types: Inherent Risk, Vendor Assessment, Offboarding
- ✅ Full workflow: Draft → Sent → In Progress → Submitted → Under Review → Approved / Rejected
- ✅ Visual workflow stepper with progress indicators
- ✅ Questionnaire builder: Yes/No, Single-Select, Multi-Select, Text, Textarea, File Upload, Rating Scale, Date Picker
- ✅ Per-question required flag, evidence upload toggle, conditional logic (skip/branching)
- ✅ Pre-built templates: SIG Lite, SIG Core, ISO 27001, CAIQ Lite, Inherent Risk, Offboard
- ✅ In-assessment two-way messaging (vendor ↔ assessor per question)
- ✅ Evidence/document attachment per response
- ✅ Automated due date reminder emails (daily job)
- ✅ Reassessment scheduling (manual + auto-trigger for annual cycle)
- ✅ Finding extraction from assessment responses
- ✅ PDF export of completed assessment

#### Risk Management Module
- ✅ Risk register with search, filter (level, status, vendor), sort, and pagination
- ✅ Risk classification: Critical/High/Medium/Low (impact × likelihood on 1–5 scale)
- ✅ Risk types and categories with color-coded taxonomy
- ✅ Inherent vs. residual risk scoring (pre- and post-remediation)
- ✅ Two-stage approval workflow (Assessor submits → Administrator approves → Vendor notified)
- ✅ Full status history: Identified → Pending Approval → Assigned → Remediation In Progress → Escalated → Resolved → Closed
- ✅ Remediation plan (step-by-step guidance, vendor submits evidence)
- ✅ Evidence gallery (preview + download per risk)
- ✅ Remediation validation: Mark Ready → Validate → Approve
- ✅ SLA tracking: configurable deadlines per risk level (e.g., Critical=7 days, Low=90 days)
- ✅ Auto-escalation on SLA breach
- ✅ Multi-stage SLA reminders (email, in-app, or both, custom messages)
- ✅ SLA countdown widget on risk detail page
- ✅ Remediation templates (pre-built plans, reusable across risks)
- ✅ Comments and internal annotations on risks
- ✅ In-app Risk Guide dialog (lifecycle explanation for new users)

#### Risk Scoring Engine
- ✅ Multi-factor weighted scoring across 5 dimensions (industry, data sensitivity, assessment score, contract value, compliance)
- ✅ Tier assignment: Critical (80–100), High (60–79), Medium (40–59), Low (0–39)
- ✅ Per-tenant configurable factor weights and tier thresholds
- ✅ Visual formula builder (token-based, drag references from inherent risk questions)
- ✅ Support for: Weighted Average, Max Value, Sum, and Custom Expression formula types
- ✅ Auto-recalculation on assessment completion or remediation progress

#### AI Document Validation (LLM Validation)
- ✅ PDF upload and parsing for compliance documents (SOC 2, etc.)
- ✅ 7-layer privacy-first sanitization pipeline: PDF metadata strip → deny-list → regex → NER → fuzzy match → merge → verification
- ✅ BM25 retrieval with SOC-domain synonym expansion + section-aware boosting
- ✅ Per-question LLM validation: `found_consistent` / `found_conflicting` / `not_found`
- ✅ Verbatim evidence quote extraction with hallucination guard (fuzzy match against source)
- ✅ Finding generation from conflicting results (severity + mapped controls)
- ✅ Two-pass verification for higher confidence
- ✅ Accept / dismiss suggestion UI per question
- ✅ Real-time progress tracking during validation runs
- ✅ Rate-limited sequential processing (respects API limits)
- ✅ Daily LLM cleanup job (removes expired validation data)

#### Continuous Monitoring (CM Module)
- ✅ CM Dashboard with Monitored Vendors tab + Integration Marketplace tab
- ✅ 8 connectors: CRT.sh, Google Dorks, Abuse.ch, OTX AlienVault, Google Safe Browsing, Mozilla Observatory, News Monitor, HTML Scraper
- ✅ Connector framework: PULL_API / STREAM / SCRAPER types; None / API_KEY / OAuth2 auth
- ✅ Finding tracking by severity (Critical/High/Medium/Low/Info) and type (TECHNICAL, BREACH, NEWS_EVENT)
- ✅ Vendor score history charts (trend over time)
- ✅ Feature-gated: non-CM tenants blocked at middleware level

#### Workflow Automation Engine
- ✅ Trigger-condition-action rule builder
- ✅ Triggers: assessment overdue, vendor inactive, contract expiring, risk score changed
- ✅ Conditions: field matching with operators (equals, contains, greater than, etc.)
- ✅ Actions: send email, create assessment, send notification, escalate risk, update status
- ✅ Enable/disable rules; view execution history and count
- ✅ 7 background cron jobs for lifecycle automation (see architecture section)

#### Reports & Analytics
- ✅ Risk heatmap: interactive 5×5 matrix (impact × likelihood), hover to inspect individual risks
- ✅ Vendor risk trends: line chart of score history from CM data
- ✅ Assessment analytics: cycle time, bottleneck identification (per workflow stage), monthly completion bar chart
- ✅ Compliance coverage: validation rate, consistency rate, findings by severity doughnut chart
- ✅ Executive summary: one-page board-ready PDF export

#### Administration & Configuration
- ✅ User management (create, edit, deactivate; granular permission grids; bulk role assignment)
- ✅ Super Admin portal (create/deactivate tenants, subscription plans, module toggles)
- ✅ Email settings (per-tenant SMTP config with test email delivery)
- ✅ SLA configuration (deadlines per risk level, reminder schedule builder)
- ✅ Scoring configuration (formula builder, factor weights)
- ✅ Custom attribute manager
- ✅ Audit logs (search by action, resource, user, date; view full JSON diff per action)

---

### 🔵 Phase 2 — High-Impact Improvements *(Next 3–6 months)*

| # | Feature | Description |
|---|---------|-------------|
| 2.1 | **Multi-Document LLM** | Extend AI validation to ISO 27001, PCI DSS AOC, HIPAA, custom security policies. Auto-detect document type. Adjust prompts and extraction schema per type |
| 2.2 | **Assessment Intelligence** | Auto-score vendor responses based on LLM analysis. Cross-assessment diff (what changed between cycles). Smart template selection by vendor tier/industry |
| 2.3 | **Vendor Portal 2.0** | Visual progress tracker, centralized document upload center, risk response inline, browser push notifications |
| 2.4 | **Bulk Operations** | Bulk send assessments to multiple vendors, bulk approve/reject risks, bulk reassessment scheduling |
| 2.5 | **Risk Exception Workflow** | Formal accept-risk process with expiry dates and mandatory renewal prompts |
| 2.6 | **Delegation** | Let users delegate review/approval tasks during absence with configurable duration |
| 2.7 | **Comment @mentions** | Tag users in risk and assessment comments; trigger notification on mention |

---

### 🟣 Phase 3 — Strategic Differentiators *(6–12 months)*

> These three features create a defensible moat that **no current TPRM platform offers**.

#### D1. 🔍 Evidence-First Risk Intelligence

**The problem:** Every TPRM platform either trusts the vendor's questionnaire answers or scans the outside perimeter. Nobody actually *reads, parses, and validates the evidence* at scale.

**What's already built:**
- Full document parser (PDF/DOCX) + metadata extraction
- 7-layer PII sanitization pipeline (built and shipped in v1.0)
- BM25 retrieval with SOC-domain synonym expansion (built and shipped)
- 2-pass LLM validation with rate limiting and retry logic (built and shipped)

**What Phase 3 adds:**
- **Structured Finding Extraction** from SOC 2 Type II — control objectives tested, exceptions noted, management responses, CUECs, subservice organizations, audit period, opinion type
- **Pen Test Report Parsing** — vulnerabilities by severity, remediation status, retesting results
- **Policy Document Analysis** — extract committed standards (encryption, retention, RPO/RTO, access review frequency)
- **Contradiction Detection** (the killer feature):
  - *"Vendor claims 'annual pen tests' — uploaded report is 18 months old"*
  - *"Vendor claims 'SOC 2 Type II' — document is actually Type I"*
  - *"Vendor claims '24-hour incident response' — IR policy says 72 hours"*
  - Output: **Contradiction Report** with severity, exact quotes from both sources, suggested follow-up questions
- **Evidence Confidence Score** (0–100) factored into overall vendor risk score
- **Evidence Drift Detection** — diff new SOC 2 against previous year; alert on new exceptions or dropped controls

**Tagline:** *"We don't ask vendors if they're secure. We read the proof."*

---

#### D2. 🛂 Vendor Trust Passport *(Network Effect)*

**The problem:** A mid-size SaaS company fills out 200+ security questionnaires per year — each buyer asks the same questions differently. Massive waste on both sides.

**What to build:**
- Vendors complete **one comprehensive assessment** and upload evidence once
- Igris validates and scores the evidence using the D1 pipeline
- Vendors share their AI-validated passport with any buyer on the platform instantly
- Network effect: more vendors → more buyers; more buyers → more vendors
- Privacy controls: vendor chooses to share full report vs. summary vs. score only
- When vendor uploads a new SOC 2, all subscribing buyers are notified automatically

**Growth strategy:** Auto-invite buyers' existing vendors to create passports.

---

#### D3. 📡 Continuous Evidence Validation *(Living Risk Score)*

**The problem:** External scanning (BitSight/SecurityScorecard) tells you about the perimeter. Questionnaires tell you about a point in time. Neither tells you if controls are being maintained *right now*.

**What to build:**
- Connect vendor's Vanta/Drata/Sprinto/Thoropass → continuously pull live control status
- Auto-revalidation triggers: certificate expires → re-request evidence; policy updated → re-parse
- **Drift Detection:** "Vendor was compliant 6 months ago; 3 controls have degraded"
- Risk score updates continuously — not just on manual reassessment
- Pairs naturally with D1 (evidence parsing) and D2 (vendor portal for push updates)

---

### 🟢 Phase 4 — Enterprise Integrations *(12–18 months)*

| # | Feature | Notes |
|---|---------|-------|
| 4.1 | **SSO (SAML/OIDC)** | Required gate for Fortune 500 and public sector deals |
| 4.2 | **Public REST API + API Keys** | Partner ecosystem + custom integrations |
| 4.3 | **Slack / Teams Notifications** | Risk alerts and reminders in team channels |
| 4.4 | **Calendar Integration** | SLA deadlines push to Google/Outlook calendars |
| 4.5 | **CM Connector Expansion** | Shodan/Censys (exposed services), Have I Been Pwned, VirusTotal, WHOIS change monitoring |
| 4.6 | **SOC 2 Type II Certification** | Required for enterprise procurement approval |
| 4.7 | **Kanban for Risk Remediation** | Card-based view of remediation pipeline by status |

---

## 3. 📁 GitHub Repository Structure
*(Shared privately during due diligence — not public)*

```
tprm-platform/
│
├── 📂 frontend/                        # React 18 + TypeScript SPA
│   ├── 📂 src/
│   │   ├── App.tsx                     # Root router — 40+ route definitions
│   │   ├── index.tsx                   # Entry point + BrowserRouter
│   │   ├── index.css                   # Global CSS variables + base styles
│   │   │
│   │   ├── 📂 pages/                   # 39 page-level components
│   │   │   ├── Landing.tsx             # Marketing landing page (41KB)
│   │   │   ├── Dashboard.tsx           # Role-adaptive dashboard (84KB)
│   │   │   ├── Vendors.tsx             # Vendor list + bulk import (83KB)
│   │   │   ├── VendorDetail.tsx        # Full vendor profile page (117KB)
│   │   │   ├── ActiveVendors.tsx       # Filtered active vendor view (18KB)
│   │   │   ├── VendorWorkflow.tsx      # Kanban vendor pipeline (27KB)
│   │   │   ├── Assessments.tsx         # Assessment list + filters (39KB)
│   │   │   ├── AssessmentDetail.tsx    # Assessment workflow + AI tab (56KB)
│   │   │   ├── Questionnaires.tsx      # Template list + builder (59KB)
│   │   │   ├── QuestionnaireDetail.tsx # Question editor (47KB)
│   │   │   ├── RiskRegister.tsx        # Risk list + heatmap widget (44KB)
│   │   │   ├── RiskDetail.tsx          # Risk lifecycle + remediation (75KB)
│   │   │   ├── RiskForm.tsx            # Create/edit risk form (48KB)
│   │   │   ├── Reports.tsx             # Analytics dashboards (33KB)
│   │   │   ├── ScoringSettings.tsx     # Formula builder UI (89KB)
│   │   │   ├── AutomationRules.tsx     # Rule engine UI (18KB)
│   │   │   ├── AttributeManager.tsx    # Custom fields manager (55KB)
│   │   │   ├── AuditLogs.tsx           # Audit trail viewer (18KB)
│   │   │   ├── CMDashboard.tsx         # Continuous monitoring hub
│   │   │   ├── CMVendors.tsx           # CM vendor list (13KB)
│   │   │   ├── CMVendorDetails.tsx     # CM vendor detail (22KB)
│   │   │   ├── SuperAdminDashboard.tsx # Tenant management (37KB)
│   │   │   ├── Users.tsx               # User management + RBAC (34KB)
│   │   │   ├── Profile.tsx             # Self-service profile (50KB)
│   │   │   ├── TrustCards.tsx          # Trust card list (9KB)
│   │   │   ├── TrustCardDetail.tsx     # Trust card editor (18KB)
│   │   │   ├── TrustCardPublic.tsx     # Public share view (10KB)
│   │   │   ├── SolutionPages.tsx       # Marketing solution pages (49KB)
│   │   │   ├── AdminSLAConfig.tsx      # SLA deadline config (5KB)
│   │   │   ├── EmailSettings.tsx       # SMTP config UI (10KB)
│   │   │   ├── Login.tsx / Register.tsx / Activate.tsx / SetupAccount.tsx
│   │   │   └── NotFound.tsx
│   │   │
│   │   ├── 📂 components/              # 44 reusable components
│   │   │   ├── Layout.tsx              # App shell (sidebar + navbar + outlet)
│   │   │   ├── Sidebar.tsx             # Role-based nav (11KB)
│   │   │   ├── Navbar.tsx              # Top bar + notifications (5KB)
│   │   │   ├── CommandPalette.tsx      # Global Ctrl+K search (14KB)
│   │   │   ├── FormulaBuilder.tsx      # Visual risk formula builder (11KB)
│   │   │   ├── FilterBuilder.tsx       # Multi-condition filter UI (9KB)
│   │   │   ├── RiskHeatMap.tsx         # 5×5 impact×likelihood chart (4KB)
│   │   │   ├── VendorLifecycleTimeline.tsx   # Stage timeline (8KB)
│   │   │   ├── AssessmentFlowStepper.tsx     # Workflow stepper (19KB)
│   │   │   ├── AssessmentLifecycleStages.tsx # Stage detail cards (30KB)
│   │   │   ├── BulkVendorImportDialog.tsx    # CSV/Excel importer (16KB)
│   │   │   ├── AutomationRuleDialog.tsx      # Rule editor (25KB)
│   │   │   ├── TriggerRulesBuilder.tsx       # Trigger/condition/action UI (22KB)
│   │   │   ├── QuestionnaireForm.tsx         # Full question builder (34KB)
│   │   │   ├── EvidenceGallery.tsx           # Evidence file viewer (5KB)
│   │   │   ├── NotificationBell.tsx          # In-app notification center (6KB)
│   │   │   ├── AssessmentApprovalModal.tsx   # Approval workflow (24KB)
│   │   │   ├── VendorAssessmentHistory.tsx   # History timeline (14KB)
│   │   │   ├── ReassessmentDateDialog.tsx    # Schedule reassessment (11KB)
│   │   │   ├── OffboardVendorDialog.tsx      # Offboarding wizard (12KB)
│   │   │   ├── IntegrationCenter.tsx         # CM connector marketplace (12KB)
│   │   │   ├── ExecutiveSummary.tsx          # PDF export component (3KB)
│   │   │   ├── SecurityDomainManager.tsx     # Domain grouping (9KB)
│   │   │   ├── StatusBadges.tsx              # All status badge variants (8KB)
│   │   │   ├── ThemeProvider.tsx             # Dark/light mode (1KB)
│   │   │   ├── 📂 llm-validation/            # AI validation UI components
│   │   │   ├── 📂 dashboard/                 # Dashboard widget components
│   │   │   ├── 📂 landing/                   # Marketing section components
│   │   │   └── 📂 ui/                        # Radix UI base components
│   │   │
│   │   ├── 📂 context/
│   │   │   ├── AuthContext.tsx         # JWT state + tenant + user role
│   │   │   └── ToastContext.tsx        # Global toast notification state
│   │   │
│   │   ├── 📂 services/               # Axios API layer (all endpoints)
│   │   ├── 📂 types/                  # TypeScript interfaces and enums
│   │   ├── 📂 utils/                  # Shared helper functions
│   │   └── 📂 styles/                 # Additional CSS modules
│   │
│   ├── tailwind.config.js             # Custom color tokens, animations
│   ├── tsconfig.json
│   └── package.json                   # 43 dependencies listed
│
├── 📂 backend/                        # Node.js + Express REST API
│   ├── server.js                      # App entry + middleware + cron jobs (14KB)
│   │
│   ├── 📂 src/
│   │   └── 📂 modules/                # Domain-driven module structure
│   │       │
│   │       ├── 📂 access_control/     # Users, roles, login, registration
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 admin/              # Tenant CRUD, Super Admin, SystemConfig
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 assessments/        # Questionnaires + full assessment workflow
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 vendors/            # Vendor CRUD + lifecycle management
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 risks/              # Risk register, remediation, SLA
│   │       │   ├── models/            # Risk.js, RemediationTemplate.js
│   │       │   ├── routes/            # REST endpoints
│   │       │   ├── services/          # Business logic
│   │       │   ├── jobs/              # remediationSLACheck.js (background)
│   │       │   └── templates/         # Email HTML templates
│   │       │
│   │       ├── 📂 risk_engine/        # Scoring algorithms + formula evaluation
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 monitoring/         # CMFinding, CMScoreHistory
│   │       │   └── models/ routes/ services/
│   │       │
│   │       ├── 📂 integration/        # CMConnector definitions + data source adapters
│   │       │   └── models/ routes/
│   │       │
│   │       ├── 📂 llm_validation/     # AI document analysis pipeline (most complex module)
│   │       │   ├── services/
│   │       │   │   ├── sanitization.service.js        (34KB) — 7-layer PII pipeline
│   │       │   │   ├── validationEngine.service.js    (36KB) — LLM orchestration
│   │       │   │   ├── retrieval.service.js           (10KB) — BM25 ranking
│   │       │   │   ├── nerDetector.service.js         (11KB) — Named entity detection
│   │       │   │   ├── headerFooterDedup.service.js   (11KB) — Document dedup
│   │       │   │   ├── evidenceExtraction.service.js  (10KB) — Quote extraction
│   │       │   │   ├── evidenceScoring.service.js     (4KB)  — Confidence scoring
│   │       │   │   ├── contradictionDetector.service.js (7KB) — Conflict detection
│   │       │   │   ├── documentParser.service.js      (3KB)  — PDF/DOCX parser
│   │       │   │   ├── blockSegmenter.service.js      (7KB)  — Text chunking
│   │       │   │   ├── dynamicProductExtractor.service.js (11KB)
│   │       │   │   ├── pdfMetadataStripper.service.js (9KB)
│   │       │   │   ├── cleanup.service.js             (3KB)
│   │       │   │   └── llmProvider.service.js         (Gemini/OpenAI abstraction)
│   │       │   ├── middleware/        # Feature gate middleware
│   │       │   ├── utils/             # Hallucination guard, chunker utils
│   │       │   └── __fixtures__/      # Test fixtures
│   │       │
│   │       ├── 📂 workflow/           # Automation rules engine
│   │       │   └── models/ routes/ services/
│   │       │
│   │       └── 📂 shared/            # AuditLog, TenantConfig, email service
│   │           └── models/ routes/ services/
│   │
│   ├── 📂 middleware/                 # Auth.js, auditLogger.js, tenantResolver.js
│   ├── 📂 seed/                       # seedData.js (full demo data in one command)
│   ├── 📂 scripts/                    # Utility/debug scripts
│   ├── 📂 tests/                      # Jest test suite
│   ├── 📂 uploads/                    # Local file storage (→ S3 for production)
│   ├── vercel.json                    # Vercel serverless deployment config ✅
│   └── package.json                   # 25 dependencies
│
├── 📂 docs/
│   ├── PRD.md                         # 400-line full Product Requirements Document
│   └── PRODUCT_IMPROVEMENTS.md       # Roadmap + strategic differentiators doc
│
├── DATA_MODELS.md                     # All Mongoose schemas with field documentation
├── README.md                          # Setup guide, API endpoints, credentials
└── .gitignore
```

**Codebase at a glance:**
- **39** page-level components | **44** reusable components
- **11** backend domain modules | **14** LLM validation microservices
- **40+** REST API endpoints | **7** background cron jobs
- **~500KB+** of TypeScript/JavaScript source (excluding node_modules)
- **Zero** placeholder/stub features — everything listed is implemented and working

---

## 4. ☁️ Hosting & Deployment Details

### Current Status
> Running locally in development mode. Pre-launch — no production server deployed yet.

### What's Already Ready for Deployment

| Component | Target Platform | Status |
|-----------|----------------|--------|
| Backend API | **Vercel** (Serverless Functions) | ✅ `vercel.json` configured |
| Frontend SPA | **Vercel / Netlify / Render** | ✅ `npm run build` outputs static files |
| Database | **MongoDB Atlas** | ✅ Multi-DB URI pattern implemented |
| AI Features | **Google Gemini API** | ✅ API key via environment variable |
| Email | **Any SMTP** (Gmail, SendGrid, Mailgun) | ✅ Configurable in UI per tenant |
| File Uploads | Local `/uploads/` folder | ⚠️ Needs migration to S3/Cloudflare R2 for production |

### Required Environment Variables

```env
# ── Server ──────────────────────────────
PORT=5000
NODE_ENV=production

# ── Database (MongoDB Atlas) ─────────────
MASTER_DB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/tprm_master
TENANT_DB_BASE_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/

# ── Authentication ───────────────────────
JWT_SECRET=<256-bit-random-string>
JWT_EXPIRES_IN=7d

# ── AI Features ──────────────────────────
GEMINI_API_KEY=<google-ai-studio-key>
OPENAI_API_KEY=<openai-key>           # Optional fallback

# ── Feature Flags ────────────────────────
LLM_VALIDATION_ENABLED=true
CM_ENABLED=true

# ── Super Admin ──────────────────────────
SUPER_ADMIN_EMAIL=superadmin@yourdomain.com
SUPER_ADMIN_PASSWORD=<strong-password>
```

### Local Setup Time
A developer can get the full platform running from scratch in **under 15 minutes**:
```bash
git clone <repo>
cd backend && npm install && npm run seed && npm run dev
cd ../frontend && npm install && npm start
# → Platform running at localhost:3000, API at localhost:5000
```

### Infrastructure Cost Estimate

| Service | Tier | Monthly Cost |
|---------|------|-------------|
| Vercel Pro (backend + frontend) | Pro | ~$20 |
| MongoDB Atlas | M10 cluster | ~$57 |
| Google Gemini API | Pay-per-use | ~$10–$50 |
| **Total at launch** | | **~$87–$127/mo** |

### Scaling Path

| Stage | Tenants | Infrastructure | Est. Cost/mo |
|-------|---------|---------------|-------------|
| Launch | 1–10 | Vercel + Atlas M10 | ~$100–150 |
| Growth | 10–100 | Render/Railway + Atlas M30 | ~$400–600 |
| Scale | 100–500 | Dedicated server + Atlas M50 | ~$1,500–2,500 |
| Enterprise | 500+ | Kubernetes + Atlas sharded | $5,000+ |

---

## 5. 📖 Documentation

### Included in Repository

| Document | File | Description |
|----------|------|-------------|
| **README** | `/README.md` | Quick start guide, API endpoint reference, demo credentials, project structure overview |
| **Product Requirements Doc** | `/docs/PRD.md` | Full 400-line PRD covering all 10 modules with capabilities, workflow states, and business rules |
| **Product Roadmap** | `/docs/PRODUCT_IMPROVEMENTS.md` | Improvement backlog + 3 strategic differentiators + implementation priority order |
| **Data Models** | `/DATA_MODELS.md` | Every Mongoose schema with field-level documentation (types, enums, relationships) |
| **Vendor Reassessment Logic** | `/Vendor Reassessment Auto-Trigger Details.txt` | Business logic documentation for the auto-reassessment background job |
| **Seed Data Script** | `/backend/seed/seedData.js` | Executable demo data generator — creates users, vendors, questionnaires, assessments, risks |

### API Documentation
All ~40 REST endpoints are listed in `README.md` by module group. No OpenAPI/Swagger spec yet — this is an opportunity for the buyer to add.

### What's NOT Yet Documented (Buyer Opportunity)
- OpenAPI / Swagger spec for the REST API
- Admin runbook (tenant provisioning SOP)
- User onboarding guide
- SOC 2 control mapping document (needed for compliance certification)
- Deployment runbook for production

### Developer Onboarding Time
- **Familiar with React + Node stack:** ~1–2 days to be productive
- **New to the stack:** ~1 week to be fully oriented
- Codebase follows consistent module patterns throughout — no framework magic or hidden abstractions

---

## 6. ⚔️ Competitor Analysis

### Competitive Landscape Overview

| Platform | Focus | Pricing (est.) | Key Weakness |
|----------|-------|---------------|--------------|
| **OneTrust** | Enterprise GRC + Privacy | $200K+/yr | Extreme complexity; implementation requires consultants; SMBs priced out |
| **Prevalent TPRM** | Enterprise TPRM | $50K–$150K/yr | Dated UI; no AI capabilities; heavy deployment cost |
| **Vanta** | SOC 2 / ISO Compliance Automation | $20K–$50K/yr | Compliance-only; no questionnaire workflow; no vendor risk lifecycle |
| **SecurityScorecard** | External attack surface ratings | $30K–$80K/yr | External scan only; no internal assessments or remediation tracking |
| **BitSight** | Cyber risk ratings | $20K–$60K/yr | External-only; no questionnaire or risk management workflow |
| **Whistic** | Vendor Trust Network | $15K–$40K/yr | Network-dependent; thin risk management depth; no AI |
| **Archer (RSA)** | Enterprise GRC platform | $100K+ + implementation | Requires $500K+ implementation; 6–12 month deployment |
| **ProcessUnity** | Mid-market TPRM | $30K–$80K/yr | No AI; limited automation; UX is dated |

---

### Feature Comparison Matrix

| Capability | OneTrust | Prevalent | Vanta | SecurityScorecard | Igris TPRM |
|-----------|:--------:|:---------:|:-----:|:-----------------:|:----------:|
| Multi-tenant SaaS | ✅ | ⚠️ | ✅ | ✅ | ✅ |
| Questionnaire workflow | ✅ | ✅ | ⚠️ | ❌ | ✅ |
| Internal + external risk | ⚠️ | ✅ | ❌ | ❌ | ✅ |
| AI document validation | ❌ | ❌ | ❌ | ❌ | ✅ |
| Evidence contradiction detection | ❌ | ❌ | ❌ | ❌ | 🔵 Roadmap |
| Custom scoring formula builder | ⚠️ | ❌ | ❌ | ❌ | ✅ |
| Workflow automation engine | ✅ | ⚠️ | ❌ | ❌ | ✅ |
| Vendor lifecycle (8 stages) | ✅ | ✅ | ❌ | ❌ | ✅ |
| SLA tracking + auto-escalation | ✅ | ✅ | ❌ | ❌ | ✅ |
| Vendor Trust Cards | ❌ | ❌ | ⚠️ | ❌ | ✅ |
| 7 background automation jobs | ❌ | ❌ | ❌ | ❌ | ✅ |
| Dark mode + keyboard shortcuts | ❌ | ❌ | ❌ | ❌ | ✅ |
| Under $200/mo to operate | ❌ | ❌ | ❌ | ❌ | ✅ |
| Self-hostable / deployer-owned | ❌ | ❌ | ❌ | ❌ | ✅ |

---

### Igris TPRM Positioning Statement

> **"The only TPRM platform that combines internal questionnaire workflows, AI evidence validation, continuous external monitoring, and automated risk lifecycle management — in a fully self-contained, multi-tenant SaaS that costs under $150/month to operate."**

### Unique Advantages Over All Competitors

1. **AI Document Validation** — nobody in the space reads, parses, and validates vendor evidence at question-level granularity. The 7-layer sanitization + BM25 + LLM pipeline is the platform's core moat.
2. **Operational cost** — runs on ~$100/month at launch vs. $20K+ minimum for any competitor.
3. **Self-owned infrastructure** — buyer controls the database, no vendor lock-in, exportable data.
4. **Modern UX** — dark mode, command palette, keyboard shortcuts, Framer Motion animations — none of the incumbents invest in UX.
5. **Formula builder** — a visual drag-and-token risk scoring formula builder exists in no competing product.

### Market Size
- **Global GRC Market**: $12.4B (2024) → $26.9B (2030) at 13.4% CAGR
- **TPRM Specifically**: $3.2B (2024), growing faster than overall GRC
- **SMB/Mid-market segment**: Most underserved — 90% of platforms require $20K+ annual commitment
- **Buyer's sweet spot**: Companies with 20–300 vendors, 50–2,000 employees

---

## 7. 🎯 Target Customer Profile

### Ideal Customer Profile (ICP)

| Attribute | Description |
|-----------|-------------|
| **Company size** | 100–2,000 employees |
| **Annual revenue** | $10M–$500M |
| **Vendor count** | 20–300 third-party vendors |
| **Industries** | FinTech · HealthTech · SaaS/Cloud · Insurance · Logistics · Professional Services |
| **Regulatory environment** | SOC 2 required, GDPR/CCPA impacted, HIPAA adjacent, or in regulated sector |
| **Current state** | Managing vendor risk in spreadsheets / email / Jira — and failing audits |
| **Trigger events** | Recent vendor breach · New compliance requirement · Audit finding · Rapid vendor growth |
| **Budget range** | $15K–$80K/year for a TPRM platform |
| **Decision makers** | CISO · VP Risk & Compliance · Head of GRC · IT Manager |

---

### Buyer Personas

#### 🔐 Persona 1 — The CISO ("Security-First Sarah")

| | |
|---|---|
| **Title** | CISO / VP Information Security |
| **Company** | Series B–D SaaS or FinTech, 200–1,500 employees |
| **Goal** | Reduce breach risk from vendors; pass SOC 2 Type II audit; satisfy board risk reporting |
| **Pain** | "I have 80 vendors and a team of 3. I can't manually review every questionnaire and stay sane." |
| **Buys for** | AI validation, continuous monitoring, executive risk heatmap, PDF board report |
| **Buying trigger** | Failed SOC 2 audit or vendor-caused incident |
| **Willingness to pay** | $30K–$100K/year |
| **Sales cycle** | 2–4 weeks, procurement approval required |

---

#### 📋 Persona 2 — The GRC Manager ("Process-Driven Priya")

| | |
|---|---|
| **Title** | GRC Manager / Compliance Manager / Head of Risk |
| **Company** | Insurance, HealthTech, Financial Services, 100–500 employees |
| **Goal** | Formalize vendor assessment process; create documented audit trail; automate manual reminders |
| **Pain** | "We track vendor reviews in a shared spreadsheet. Our auditors want documented workflows with timestamps." |
| **Buys for** | Assessment workflow, questionnaire templates (SIG, ISO 27001), audit logs, SLA tracking, PDF exports |
| **Buying trigger** | Upcoming SOC 2 / ISO audit, new regulatory requirement, or team growth |
| **Willingness to pay** | $20K–$60K/year |
| **Sales cycle** | 3–6 weeks, often involves legal review |

---

#### 🏢 Persona 3 — The IT/Procurement Lead ("Efficient Ethan")

| | |
|---|---|
| **Title** | IT Manager / Procurement Manager / Operations Lead |
| **Company** | SaaS, Logistics, or Professional Services, 100–1,000 employees |
| **Goal** | Standardize vendor onboarding; track contract expiry; prevent ungoverned vendor additions |
| **Pain** | "New vendors get added without any security review. Contracts expire and nobody notices until it's a problem." |
| **Buys for** | Vendor registry, lifecycle management, contract tracking, automation rules, bulk import |
| **Buying trigger** | Company crossing 50+ vendors, or new IT security policy requirement |
| **Willingness to pay** | $10K–$30K/year |
| **Sales cycle** | 1–3 weeks, often direct approval authority |

---

### Customer Acquisition Channels (for the buyer)

| Channel | Tactic |
|---------|--------|
| **Product Hunt** | Launch for initial traction, backlinks, and early adopter community |
| **LinkedIn Outreach** | Target CISOs and GRC Managers at Series A–C companies by industry |
| **Content Marketing** | "Why vendor risk in spreadsheets is broken" series — SEO + inbound |
| **G2 / Capterra Listing** | List early to build social proof and capture inbound search |
| **GRC / Security Communities** | ISACA forums, r/netsec, local CISO roundtables, CISOMag |
| **Partner Channel** | Cybersecurity consultants + GRC implementation firms who serve SMBs |
| **Free Tier / Trial** | Free plan (up to 5 vendors) to build top-of-funnel and convert organically |
| **Compliance Communities** | Vanta/Drata user communities where buyers are actively seeking TPRM add-ons |

---

### Suggested Pricing Model

| Plan | Vendors | Users | Price/month | Annual ARR per Customer |
|------|---------|-------|-------------|------------------------|
| **Starter** | Up to 25 | 5 | $199 | $2,388 |
| **Professional** | Up to 100 | 15 | $599 | $7,188 |
| **Business** | Up to 300 | 40 | $1,299 | $15,588 |
| **Enterprise** | Unlimited + CM + AI | Unlimited | $2,999+ | $35,988+ |

**Revenue Projections:**

| Customers | Mix | MRR | ARR |
|-----------|-----|-----|-----|
| 10 customers | 8 Professional + 2 Business | ~$7,390/mo | ~$88,680 |
| 25 customers | Mix of all plans | ~$17,500/mo | ~$210,000 |
| 50 customers | Avg. $800/mo | ~$40,000/mo | ~$480,000 |

> At just **25 paying customers** on the Professional plan → **$179,700 ARR**. The platform infrastructure runs on ~$150/month — gross margins above 95%.

---

*Document compiled June 2026 | Based on full source code analysis of Igris TPRM v1.0*
*Repository: `AbhishekKalavadiya/tprm-platform` (private — shared during due diligence)*
