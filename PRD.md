# Product Requirements Document (PRD)
## TPRM Tool — Third-Party Risk Management Platform

**Version:** 1.0  
**Last Updated:** June 7, 2026  
**Status:** In Development  

---

## 1. Product Overview

### 1.1 Vision
An enterprise-grade, AI-powered Third-Party Risk Management (TPRM) platform that transforms how organizations assess, monitor, and manage vendor security risks. The platform replaces manual, spreadsheet-driven vendor risk processes with an intelligent, automated system that provides continuous visibility into third-party risk posture.

### 1.2 Problem Statement
Organizations face increasing regulatory pressure and security threats from their vendor ecosystems. Current TPRM processes suffer from:
- **Manual, time-consuming** vendor assessments based on questionnaires with no automated validation
- **Point-in-time snapshots** that miss emerging threats between assessment cycles
- **No evidence verification** — vendor self-attestations are taken at face value
- **Fragmented workflows** across spreadsheets, email, and disconnected tools
- **Lack of visibility** into vendor security posture for stakeholders outside the security team

### 1.3 Target Users
| Role | Description |
|------|-------------|
| **Administrator** | Full platform configuration, tenant management, user provisioning |
| **Risk Manager** | Oversees vendor portfolio risk, manages risk register, approves risk treatments |
| **Assessor** | Conducts vendor assessments, reviews evidence, validates remediations |
| **Business Owner** | Owns vendor relationships, views risk posture of assigned vendors |
| **Business Manager** | Executive oversight, escalation handling |
| **Reviewer** | Read-only access for compliance/audit review |
| **Collaborator** | Limited collaboration on specific assessments |
| **Vendor** | External user who completes assigned questionnaires and submits evidence |
| **Auditor** | Read-only access to audit logs and compliance records |

### 1.4 Product Type
Multi-tenant SaaS platform with role-based access control, deployed as a web application.

---

## 2. Technology Stack

### 2.1 Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.2.0 | Core UI framework |
| TypeScript | 5.9 | Type-safe development |
| React Router DOM | v6 | Client-side routing |
| Tailwind CSS | 3.x | Utility-first styling |
| Radix UI | Latest | Accessible UI primitives (Dialog, Dropdown, Tabs, Accordion, etc.) |
| Lucide React | Latest | Icon system |
| Chart.js + react-chartjs-2 | Latest | Data visualizations & dashboards |
| React Hook Form + Zod | Latest | Form management & schema validation |
| Axios | Latest | HTTP client |
| Framer Motion | Latest | Animations & transitions |
| jsPDF + jsPDF-AutoTable | Latest | PDF report generation |
| XLSX | Latest | Excel import/export |

### 2.2 Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| Node.js | 18+ | Runtime environment |
| Express.js | 4.18.2 | HTTP framework |
| MongoDB | 8.0.3 | Primary database (via Mongoose ODM) |
| JWT (jsonwebtoken) | 9.0.2 | Stateless authentication |
| bcryptjs | Latest | Password hashing |
| Joi | 18.0 | Request validation |
| express-validator | Latest | Route-level input validation |
| express-rate-limit | Latest | API rate limiting |
| Nodemailer | 7.0.12 | Transactional email |
| node-cron | 4.2.1 | Background job scheduling |
| PDF-parse | Latest | PDF document parsing |
| Mammoth | Latest | Word document parsing |
| Natural.js | Latest | NLP — sentiment analysis |
| Compromise | Latest | NLP — named entity recognition |
| RSS-parser | Latest | News & feed monitoring |

### 2.3 AI/LLM Integration
| Technology | Purpose |
|------------|---------|
| Google Generative AI SDK (`@google/generative-ai` 0.24.1) | LLM-powered evidence validation |
| z.ai (GLM models) | Alternative LLM provider (higher rate limits) |
| Custom NER Pipeline (Natural.js + Compromise) | Local entity detection for PII sanitization |

### 2.4 Database Architecture
- **Multi-tenant isolation** via separate MongoDB databases per tenant
- **Master database** (`tprm_master`) for tenant metadata, system config, connector definitions
- **Tenant databases** (`tprm_[tenant_slug]`) for all operational data — users, vendors, assessments, risks
- **Dynamic connection pooling** with lazy-loaded connections and automatic cleanup
- **37 MongoDB models** across master and tenant databases

### 2.5 Deployment
| Target | Details |
|--------|---------|
| Local | `npm run dev` (backend) + `npm start` (frontend) |
| Vercel | Serverless function deployment with scheduler workarounds |
| Docker | Containerized Node.js with MongoDB |
| CI/CD | Git-based deployment pipeline |

---

## 3. Implemented Features

### 3.1 Authentication & Access Control

**JWT-Based Authentication**
- Email/password login with bcrypt password hashing
- Account activation via email token
- Password reset workflow
- Profile management (update profile, change password)

**Role-Based Access Control (RBAC)**
- 9 distinct user roles with granular permissions
- 20+ permission types (e.g., `vendors_view`, `risks_approve`, `llm_validation_run`)
- Route-level permission guards (`AuthGuard.RequirePermission`)
- Frontend permission checks via `AuthContext.hasPermission`
- Feature flags per tenant and per user for module-level gating

**Permission Types:**
`dashboard_view`, `vendors_view`, `vendors_manage`, `assessments_view`, `assessments_manage`, `questionnaires_manage`, `risks_view`, `risks_manage`, `risks_approve`, `users_manage`, `reports_view`, `settings_manage`, `cm_view`, `cm_manage`, `llm_validation_run`, and more.

---

### 3.2 Vendor Lifecycle Management

**Vendor Profile**
- Comprehensive vendor records: contact info, industry, size, location
- Risk tier classification: Critical, High, Medium, Low
- Contract tracking: start/end dates, contract value, renewal dates
- Certification tracking with expiry dates (SOC2, ISO 27001, etc.)
- Data classification flags: PII, PCI, PHI handling
- Custom attributes (admin-configurable dynamic fields)
- Evidence score tracking (LLM validation coverage percentage)

**Vendor Lifecycle States**
```
Onboarding → Assessment Pending → Assessment In Progress → Under Review → 
Approved (Active) → Reassessment Due → Offboarding → Offboarded
```

**Pipeline/Kanban View**
- Visual pipeline board deriving stage from vendor status, assessment state, and open risks
- Drag-and-drop interface for quick status changes

**Bulk Operations**
- Excel import for bulk vendor onboarding
- Export vendor data to Excel/PDF

**Vendor Offboarding**
- Structured offboarding workflow with exit questionnaire
- Offboarding approval gate
- Automated candidate identification based on contract expiry

**Auto-Reassessment**
- Configurable reassessment frequency per vendor (quarterly, semi-annual, annual)
- Automatic reassessment triggering via background scheduler
- Due date tracking and overdue notifications

---

### 3.3 Assessment & Questionnaire Engine

**Questionnaire Builder**
- Multi-type questions: Yes/No, Single Select, Multiple Select, Free Text, Numeric, File Upload, Date
- Question weighting for scoring impact
- Conditional logic — questions appear/hide based on previous answers (trigger rules)
- Security domain categorization (organize questions by control area)
- Questionnaire types: Inherent Risk Assessment, Vendor Questionnaire, Offboarding
- Scoring configuration: Quantitative (numeric) and Qualitative (descriptive)
- Reusable templates across assessments

**Assessment Workflow**
```
Draft → Sent to Vendor → In Progress → Submitted → Under Review → Approved / Rejected
```

- **Inherent Risk Assessment:** Pre-questionnaire risk classification based on vendor attributes
- **Vendor Questionnaire:** Detailed security assessment completed by the vendor
- Multi-assessor collaboration with internal comments
- Follow-up question workflow for clarification with vendors
- Assessment comparison: view previous vs. current assessment side-by-side
- Document uploads & attachment management
- Risk score auto-calculation using configurable scoring formulas

**Assessment Messages**
- Threaded Q&A between assessor and vendor within each assessment
- Message history for audit trail

---

### 3.4 Risk Register & Management

**Risk Identification**
- Sources: Questionnaire findings, Assessment results, Manual entry, Auto-flagged by system
- Auto-promotion of assessment findings to tracked risks
- Risk classification: type, category, framework control mapping

**Risk Scoring**
- **Inherent Risk:** Impact (1-5) x Likelihood (1-5) = Score (1-25)
- **Residual Risk:** Post-control assessment after vendor remediation
- Priority levels: P0 (Critical), P1 (High), P2 (Medium), P3 (Low)
- Configurable scoring models and formulas via admin settings

**Two-Stage Approval Workflow**
```
Draft (Assessor creates) → Pending Admin Review → Approved (visible to vendor) / Rejected
```
This ensures quality control — risks are validated by admins before vendors are notified, preventing noise and maintaining credibility.

**Risk Treatment**
- Treatment options: Mitigate, Accept, Transfer, Avoid
- Risk acceptance with justification and conditions
- Treatment plan documentation

**15+ Risk Status States**
```
Identified → Under Assessment → Pending Admin Review → Approved → 
Awaiting Vendor Response → In Remediation → Pending Validation → 
Validated → Resolved → Closed (and more)
```

**Remediation Tracking**
- Vendor submits remediation plan with steps, timeline, and responsible parties
- Assessor validates remediation implementation
- Evidence collection: vendors upload proof of remediation
- Reusable remediation templates with step-by-step instructions

**SLA Management**
- Configurable SLA deadlines by risk severity level
- Auto-calculated due dates based on risk creation and severity
- SLA breach alerts and escalation notifications
- Overdue remediation tracking

---

### 3.5 AI-Powered Evidence Validation (LLM Module)

> **This is the core differentiator of the platform.**

**Document Processing Pipeline**
1. **Upload:** Vendor compliance documents (PDF, Word, Text)
2. **Parse:** Extract text with PDF-parse, Mammoth, or plain text reader
3. **Sanitize:** Remove PII, vendor names, author metadata locally (never sent to LLM)
4. **Segment:** Split into logical blocks (headers, paragraphs, sections)
5. **Approve:** Assessor reviews sanitized content before LLM analysis
6. **Analyze:** LLM evaluates evidence against questionnaire responses
7. **Report:** Generate suggestions, contradictions, and evidence scores

**Key Capabilities**
- **Contradiction Detection:** Identifies mismatches between vendor questionnaire answers and claims in their compliance documents
- **Evidence Extraction:** Pulls exact quotes from documents that support or refute vendor claims
- **Evidence Scoring:** Rates evidence quality and calculates coverage percentage (0-100%) across security domains
- **Control Mapping:** Identifies SOC2, ISO 27001, NIST CSF controls mentioned in documents
- **Missing Control Detection:** Flags security controls that should be present but aren't evidenced

**Privacy & Cost Controls**
- **Local PII Sanitization:** All personally identifiable information stripped before LLM analysis — names, emails, phone numbers, org names removed locally using NLP
- **Assessor Approval Gate:** Human must review and approve sanitized content before LLM processing
- **Per-Job Budget Caps:** Default $1.00 USD per validation job, configurable
- **Rate Limiting:** RPM throttling (default 3 RPM for free tier)
- **Automatic Retry:** Exponential backoff on LLM API failures
- **Cost Tracking:** Input/output token counting with USD cost estimation

**Validation Job Lifecycle**
```
Pending → Sanitizing → Awaiting Approval → Running → Completed / Failed / Aborted (Budget)
```

---

### 3.6 Trust Cards

**Concept:** Shareable, LLM-generated security posture summaries for each vendor — a "trust passport" that vendors can share with prospects and customers.

**Features**
- Per-domain summaries generated by LLM (e.g., "Identity & Access Control," "Data Protection," "Incident Response")
- Vendor certification snapshot (SOC2 status, ISO 27001, etc.)
- Risk tier and assessment date
- Version tracking — cards update with new assessments
- **Public sharing:** Generate a unique URL, optionally email-gated
- **Public view page:** No authentication required for shared links

---

### 3.7 Continuous Monitoring (CM)

**9 Threat Intelligence Connectors**
| Connector | Type | What It Monitors |
|-----------|------|------------------|
| crt.sh | Certificate Transparency | Discover subdomains & certificates |
| AlienVault OTX | Threat Intel | Malware activity, IP reputation |
| Abuse.ch | Malware/Phishing | Known malware URLs, phishing campaigns |
| Google Safe Browsing | Web Safety | Malware, phishing, unwanted software |
| Google Dorks | OSINT | Exposed files, data leaks, misconfigurations |
| Mozilla Observatory | Security Config | TLS, headers, cookies, security practices |
| HTML Scraper | Compliance | Scrape compliance statements from vendor sites |
| News Monitor | RSS/News | Breach mentions, security incidents, company news |
| Mock Discovery | Demo | Testing & demonstration data |

**Monitoring Features**
- Auto-discover related domains, subdomains, and IP addresses
- Real-time findings with severity classification (Critical/High/Medium/Low/Info)
- Finding types: Technical, Breach, News Event, Vulnerability, Exposure, Asset Discovery
- Compliance mapping: findings mapped to NIST, ISO 27001, SOC2 controls
- Risk score aggregation from multiple data sources with historical trends
- Score history timeline visualization
- Alert management: suppress false positives, resolve findings
- On-demand scan triggering
- Tier-based feature gating: Starter, Growth, Enterprise

**Continuous Monitoring Architecture**
- Background scheduled scans (configurable per connector — daily/weekly)
- Per-tenant connector configuration and API key management
- Master database stores connector definitions; tenant databases store findings
- Notification system for new critical findings

---

### 3.8 Workflow Automation

**Event-Driven Automation Rules**
- **Trigger Events:** `vendor_created`, `assessment_completed`, `assessment_overdue`, `risk_score_changed`, `contract_expiring`, `scheduled`
- **Conditions:** Field-level operators (equals, not_equals, greater_than, less_than, contains, in, not_in) with AND/OR logic
- **Actions:**
  - `send_email` — Notify stakeholders
  - `update_field` — Change vendor/assessment fields
  - `create_assessment` — Auto-create assessments for new vendors
  - `change_status` — Transition vendor/assessment status
  - `assign_user` — Auto-assign assessors or business owners
  - `archive_vendor` — Archive inactive vendors
  - `send_notification` — In-app notification

**Scheduling**
- Scheduled triggers: daily, weekly, monthly
- Run-once or repeating rules with configurable cooldown periods
- Auto-reassessment based on vendor reassessment frequency
- Auto-archive for vendors with expired contracts

**Vendor Offboarding Automation**
- Automatic offboarding candidate identification
- Offboarding questionnaire assignment
- Approval workflow for offboarding completion

---

### 3.9 Reporting & Analytics

**Dashboard**
- Role-based dashboard with metrics tailored to each user role
- Vendor risk distribution charts
- Assessment pipeline status
- Overdue assessment/risk tracking
- Risk trend visualization

**Report Generation**
- PDF reports (jsPDF + AutoTable)
- Excel exports (XLSX)
- Filterable and sortable across vendors, assessments, risks

**Audit Trail**
- Immutable audit log of every action in the system
- Captures: userId, action, resourceType, resourceId, previousState, newState, IP address, timestamp
- Action types: LOGIN, VENDOR_CREATE, ASSESSMENT_SUBMIT, RISK_APPROVE, and many more
- Dedicated audit log viewer page for compliance teams

---

### 3.10 Administration & Configuration

**Multi-Tenant Management**
- Super Admin dashboard for managing all tenants
- Create, activate/deactivate tenants
- Subscription plans: Free, Basic, Professional, Enterprise
- Module licensing: enable/disable TPRM and CM per tenant

**Tenant Configuration**
- Scoring model configuration (formulas, weights)
- Risk scoring formulas with custom formula builder
- Email settings (SMTP host, port, credentials per tenant)
- Custom attributes: admin-defined dynamic fields for vendors, assessments, risks
- Security domain management for assessment categorization

**User Management**
- Create, edit, deactivate users within a tenant
- Role assignment
- Notification preferences per user

---

### 3.11 Search & Navigation

- **Global Search:** Full-text search across vendors, assessments, and risks
- **Sidebar Navigation:** Context-aware sidebar with role-based menu items
- **In-App Notifications:** Real-time notification bell with unread tracking

---

## 4. System Architecture

### 4.1 Module Architecture (Vertical Slices)
```
backend/src/modules/
├── access_control/     # Auth, users, roles, permissions
├── admin/              # Tenant management, system config
├── assessments/        # Questionnaires, assessments, trust cards
├── integration/        # CM connector registry
├── llm_validation/     # AI evidence validation pipeline
├── monitoring/         # Continuous monitoring engine
├── risks/              # Risk register, remediation, SLA
├── shared/             # Audit logs, notifications, reports, custom attributes
└── workflow/           # Automation rules, offboarding, lifecycle scheduling
```

Each module is self-contained with its own models, routes, services, and middleware.

### 4.2 Data Model Summary
| Category | Models | Count |
|----------|--------|-------|
| Master DB | MasterTenant, SystemConfig, CMConnector, CMConnectorField | 4 |
| Access Control | User | 1 |
| Vendors | Vendor | 1 |
| Assessments | Questionnaire, Assessment, AssessmentMessage, SecurityDomain, TrustCard | 5 |
| Risks | Risk, RiskType, RiskCategory, RiskStage, RiskStatusHistory, RiskComment, RemediationTemplate, RemediationEvidence | 8 |
| Monitoring | CMVendor, CMFinding, CMNotification, CMScoreHistory, CMTenantConnector | 5 |
| LLM Validation | ValidationJob, SanitizedDocument, Detection, DocumentIntelligence | 4 |
| Workflow | AutomationRule, WorkflowConfig | 2 |
| Shared | AuditLog, CustomAttribute, Notification, TenantConfig | 4 |
| **Total** | | **37** |

### 4.3 API Surface
- **100+ REST API endpoints** across 9 modules
- Route-level authentication and permission guards
- Joi/express-validator input validation
- Rate limiting on sensitive endpoints (auth)
- CORS configuration with origin whitelisting

### 4.4 Background Jobs
| Job | Schedule | Purpose |
|-----|----------|---------|
| Assessment Reminders | Every 1 hour | Email reminders for overdue assessments |
| Reassessment Trigger | Daily 02:00 | Auto-create assessments for due vendors |
| LLM Job Cleanup | Daily 02:00 | Remove old validation jobs & documents |
| Remediation SLA Check | Hourly | Alert on overdue remediations |
| CM Scanning | Configurable | Periodic threat intelligence scans |

---

## 5. Security Features

| Feature | Implementation |
|---------|---------------|
| Password Security | bcryptjs hashing (10 salt rounds) |
| Authentication | JWT tokens with configurable expiry |
| Authorization | Route-level RBAC with 20+ permissions |
| Input Validation | Joi schemas + express-validator on all routes |
| Rate Limiting | express-rate-limit on auth endpoints |
| CORS | Configurable origin whitelist with credentials |
| Multi-Tenant Isolation | Separate MongoDB databases per tenant |
| Audit Logging | Immutable log with IP, timestamp, state diffs |
| PII Protection | Local NLP-based sanitization before LLM processing |
| Error Handling | Sensitive data stripped from error responses |

---

## 6. What Makes This Product Unique

### 6.1 Evidence-First Risk Intelligence
Unlike traditional TPRM tools that rely solely on vendor self-attestation via questionnaires, this platform introduces **AI-powered evidence validation**:
- Vendors submit compliance documents (SOC2 reports, ISO certs, security policies)
- The system **automatically cross-references** document claims against questionnaire answers
- **Contradictions are flagged** — e.g., vendor claims 24/7 monitoring but document says "business hours only"
- **Evidence coverage is scored** (0-100%), showing which security domains have strong/weak evidence
- All PII is stripped locally before any data reaches the LLM — **privacy by design**

This shifts TPRM from "trust what vendors say" to "verify what vendors prove."

### 6.2 Privacy-First AI Architecture
Most AI-powered tools send raw vendor data to LLMs. This platform:
- Runs a **full NLP pipeline locally** (NER, PII detection, entity extraction)
- **Strips all identifying information** (names, emails, org names, metadata) before LLM analysis
- Requires **human approval** of sanitized content before LLM processing
- Provides **per-job cost caps and rate limiting** to prevent runaway costs
- Tracks **token usage and cost** per validation job

### 6.3 Trust Cards — Vendor Security Passports
A novel feature: **shareable, LLM-generated security posture cards** that act as a vendor's security resume:
- Auto-generated domain-by-domain security summaries
- Publicly shareable via unique URLs (optionally email-gated)
- Updated automatically with each new assessment
- Vendors can share with their own customers to demonstrate security posture

No other TPRM tool provides this kind of bidirectional transparency.

### 6.4 Two-Stage Risk Governance
Risks follow a **two-stage approval workflow** unique to this platform:
1. Assessors create and classify risks
2. Admins review and approve before vendors are notified

This prevents noise (vendors aren't flooded with premature findings) and ensures quality (every risk is validated before action is requested).

### 6.5 9-Connector Continuous Monitoring
Real-time threat intelligence from 9 specialized connectors covering:
- Certificate transparency (subdomain discovery)
- Malware & phishing databases
- Web safety APIs
- OSINT via Google dorking
- Security configuration analysis
- Compliance page scraping
- News & breach monitoring

Findings are **automatically mapped to compliance frameworks** (NIST CSF, ISO 27001, SOC2), bridging the gap between security operations and compliance reporting.

### 6.6 Complete Vendor Lifecycle Automation
From onboarding to offboarding, every stage is automated:
- Auto-create assessments when vendors are added
- Auto-reassess on configurable schedules
- Auto-archive inactive vendors
- Auto-notify on SLA breaches
- Structured offboarding with exit questionnaires and approval gates
- Event-driven rules with conditional logic and cooldown periods

### 6.7 True Multi-Tenant Isolation
Unlike platforms that use row-level isolation, this platform uses **database-level tenant isolation**:
- Each tenant gets its own MongoDB database
- No data leakage risk between tenants
- Independent scaling per tenant
- Tenant-specific configuration (scoring, email, attributes, features)

### 6.8 Configurable Risk Intelligence
- **Custom scoring formulas** — admins define how risk scores are calculated
- **Custom attributes** — add any field to vendors, assessments, or risks without code changes
- **Security domains** — define assessment categories that match your framework
- **Remediation templates** — reusable step-by-step remediation playbooks
- **SLA configuration** — set response deadlines by risk severity

---

## 7. Pages & User Interface

### 7.1 Page Inventory (40+ Pages)

**Public / Marketing**
- Landing page, Feature pages, Solution pages (CISOs, GRC, Procurement, Finance, Healthcare, SaaS)

**Authentication**
- Login, Register, Activate Account, Setup Account

**Core Workflow**
- Dashboard (role-based), Vendors list, Vendor Detail, Active Vendors, Vendor Pipeline (Kanban)
- Assessments list, Assessment Detail, Questionnaires list, Questionnaire Detail (builder)
- Risk Register, Risk Detail, Risk Form

**Continuous Monitoring**
- CM Dashboard, CM Vendors, CM Vendor Details, CM Integrations Marketplace

**Trust Cards**
- Trust Cards list, Trust Card Detail, Trust Card Public View

**Administration**
- Settings, Email Settings, Scoring Settings, Automation Rules
- Custom Attribute Manager, User Management, Audit Logs
- SLA Configuration, Remediation Templates
- Super Admin Dashboard (multi-tenant)

**User**
- Profile, Notifications

---

## 8. API Endpoints Summary

| Module | Endpoint Count | Key Operations |
|--------|---------------|----------------|
| Auth & Users | ~10 | Login, register, activate, profile management |
| Vendors | ~10 | CRUD, pipeline view, bulk import, offboarding |
| Assessments | ~20 | Lifecycle management, approval, messaging, LLM validation |
| Questionnaires | ~5 | CRUD, question management, security domains |
| Risks | ~25 | CRUD, approval workflow, vendor response, remediation, SLA |
| Continuous Monitoring | ~15 | Vendor monitoring, findings, scans, notifications |
| Trust Cards | ~5 | Generate, list, public view |
| Automation | ~5 | Offboarding, reassessment, archive triggers |
| Shared | ~15 | Dashboard, audit logs, search, reports, uploads, notifications |
| Admin | ~5 | Tenant management, config |
| **Total** | **~115** | |

---

## 9. Future Considerations

- Workflow stage configuration per tenant (planned, not yet built)
- Additional LLM providers beyond Gemini/z.ai
- Vendor portal (dedicated vendor-facing interface)
- API integrations with GRC platforms (ServiceNow, OneTrust, etc.)
- SSO / SAML authentication
- Advanced analytics and BI dashboards
- Mobile application

---

## 10. Glossary

| Term | Definition |
|------|-----------|
| **TPRM** | Third-Party Risk Management |
| **CM** | Continuous Monitoring |
| **Trust Card** | Shareable security posture summary for a vendor |
| **Evidence Score** | Percentage (0-100%) of security domains covered by validated evidence |
| **Inherent Risk** | Risk before any controls are applied (Impact x Likelihood) |
| **Residual Risk** | Risk remaining after vendor controls are considered |
| **Security Domain** | Category of security controls (e.g., Access Control, Data Protection) |
| **SLA** | Service Level Agreement — response time requirements by risk severity |
| **NER** | Named Entity Recognition — identifying entities (names, orgs) in text |
| **PII** | Personally Identifiable Information |
