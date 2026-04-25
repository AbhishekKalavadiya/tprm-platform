# Igris TPRM — Product Requirements Document (PRD)

> **Product Name:** Igris TPRM (Third-Party Risk Management Platform)
> **Version:** 1.0
> **Date:** 2026-04-25
> **Type:** Current State Documentation

---

## 1. Product Overview

Igris TPRM is a multi-tenant, enterprise-grade Third-Party Risk Management platform that enables organizations to onboard, assess, monitor, and manage risk across their entire vendor portfolio. The platform provides end-to-end vendor lifecycle management — from initial onboarding and risk assessment through continuous monitoring, remediation tracking, and offboarding.

**Target Users:** GRC teams, vendor risk managers, compliance officers, IT security teams, auditors, and business owners responsible for third-party relationships.

**Platform Model:** Multi-tenant SaaS with tenant-isolated databases. Each organization (tenant) operates in a fully isolated environment with its own data, users, and configuration.

---

## 2. User Roles & Permissions

The platform supports role-based access control (RBAC) with the following roles:

| Role | Description |
|------|-------------|
| **Administrator** | Full platform access. Manages users, settings, automation rules, and all modules. |
| **Risk Manager** | Manages the risk register, remediation workflows, SLA configuration, and risk approvals. |
| **Assessor** | Creates and manages vendor assessments, reviews questionnaire responses, flags findings. |
| **Reviewer** | Reviews completed assessments and provides approval/rejection decisions. |
| **Business Owner** | Sees only assigned vendors and their associated assessments/risks. Responsible for vendor relationship. |
| **Collaborator** | General access to view and contribute to assessments and vendor records. |
| **Auditor** | Read-only access to audit logs, reports, and compliance data. |
| **Vendor** | External user. Completes assigned questionnaires, submits remediation evidence, views own risks. |
| **Super Admin** | Platform-level administrator. Manages tenants, subscriptions, and system-wide configuration. |

Permissions are granular and configurable per role. Feature flags can augment role defaults (e.g., enabling LLM validation or Continuous Monitoring for specific tenants).

---

## 3. Core Modules

### 3.1 Vendor Management

**Purpose:** Central registry for all third-party vendors with full lifecycle tracking.

**Capabilities:**

- **Vendor Registry** — Create, view, edit, and deactivate vendor records. Each vendor captures: name, contacts, industry, website, department, data classification (personal, financial, health), certifications, contract details (value, start/end dates), and internal ownership.
- **Risk Tier Classification** — Vendors are classified as Critical, High, Medium, or Low risk tier, calculated by the risk scoring engine or assigned manually.
- **Vendor Lifecycle** — Tracks vendors through stages: Onboarding → Inherent Assessment → Vendor In-Progress → Under Review → Risk Management → Completed/Rejected/Offboarded. Visual timeline shows lifecycle progression.
- **Business Owner Assignment** — Vendors can be assigned to Business Owners who then have scoped visibility to only their assigned vendors.
- **Bulk Vendor Import** — Upload CSV or Excel files to import multiple vendors at once. Includes column auto-mapping, per-row validation, error preview, and a downloadable template.
- **Custom Attributes** — Extensible metadata fields (text, number, date, select, multi-select, checkbox) that can be added per-tenant and grouped by category.
- **Vendor Search & Filtering** — Full-text search across vendor fields. Multi-condition filter builder with operators (equals, contains, date range). Sort by name, risk tier, status, contract date.
- **Active Vendors View** — Dedicated filtered view showing only active vendors.
- **Vendor Export** — Export vendor data and summaries.

---

### 3.2 Assessment Management

**Purpose:** Structured questionnaire-based assessments to evaluate vendor compliance and risk posture.

**Capabilities:**

- **Assessment Types:**
  - *Inherent Risk Assessment* — Initial risk baseline evaluation during onboarding.
  - *Vendor Assessment* — Full compliance questionnaire sent to the vendor.
  - *Offboarding Assessment* — Exit questionnaire during vendor offboarding.

- **Questionnaire Library** — Pre-built templates (SIG Lite, SIG Core, ISO 27001, CAIQ Lite, Inherent Risk, Offboard) plus custom questionnaire creation. Supports multiple question types: text, textarea, radio, checkbox, file upload, rating scale, date picker. Questions can be marked as required, with evidence upload toggles.

- **Assessment Workflow:**
  - Draft → Sent → In Progress → Submitted → Under Review → Approved/Rejected/Closed
  - Visual progress stepper shows current stage
  - Progress bars with color-coded status indicators

- **Response Collection** — Vendors complete questionnaires with text answers, selections, and file/evidence uploads. Assessors can add comments and severity flags per response.

- **In-Assessment Messaging** — Two-way messaging threads within assessments for vendor-assessor communication on specific questions.

- **Automated Reminders** — Daily automated reminders for upcoming and overdue assessments sent via email and in-app notifications.

- **Reassessment Scheduling** — Manual or automatic reassessment triggers. Vendors can be scheduled for periodic reassessment (e.g., annual cycle). Automated daily check identifies vendors due for reassessment.

- **Finding Extraction** — Automatically extract flagged findings from assessment responses for risk creation.

- **Final Rating** — Assessors assign a final risk rating (Critical/High/Medium/Low) and set the next reassessment date upon assessment completion.

- **Assessment Export** — Download assessment as PDF.

---

### 3.3 Risk Management

**Purpose:** Identify, track, approve, remediate, and close vendor-related risks through a structured lifecycle.

**Capabilities:**

- **Risk Register** — Central inventory of all risks with search, filtering (by level, status, approval status, vendor), sorting, and pagination. Summary statistics show totals by level, overdue count, and pending approvals.

- **Risk Identification Sources:**
  - Manual creation by risk managers
  - Auto-flagged from assessment responses
  - Generated from questionnaire findings
  - Imported from continuous monitoring

- **Risk Classification:**
  - *Risk Level:* Critical, High, Medium, Low (calculated from impact × likelihood)
  - *Impact & Likelihood:* Scored on 1–5 scale each
  - *Risk Type & Category:* Organized taxonomy with color-coded types
  - *Inherent vs. Residual Risk:* Separate scoring pre- and post-remediation

- **Two-Stage Approval Workflow:**
  1. Assessor/Risk Manager identifies and submits risk
  2. Administrator approves → risk becomes visible to the vendor
  Pending approval queue for administrators.

- **Risk Lifecycle States:** Identified → Pending Approval → Assigned → Remediation In Progress → Escalated → Resolved → Closed. Full status history with timestamps.

- **Remediation Management:**
  - Remediation plans with step-by-step guidance
  - Vendor submits remediation evidence (documents, screenshots)
  - Evidence gallery with preview and download
  - Validation and approval workflow (Mark Ready → Validate → Approve)

- **SLA Tracking:**
  - Configurable deadlines per risk level (e.g., Critical = 7 days, Low = 90 days)
  - Multi-stage reminder schedule (email, in-app, or both)
  - Auto-escalation when SLA is breached
  - Visual countdown on risk detail page

- **Remediation Templates** — Pre-built remediation plan templates for common risk types, reusable across risks.

- **Comments & Collaboration** — Annotate risks with internal notes and comments. Full audit trail.

- **Risk Guide** — In-app informational dialog explaining risk lifecycle, levels, and remediation process.

---

### 3.4 Risk Scoring Engine

**Purpose:** Algorithmic risk scoring and tier classification for vendors.

**Capabilities:**

- **Multi-Factor Weighted Scoring** — Calculates vendor risk score across configurable dimensions:
  - Industry classification (default 20%)
  - Data elements handled (default 25%)
  - Assessment completion score (default 30%)
  - Contract value (default 15%)
  - Compliance status (default 10%)

- **Tier Assignment:** Score maps to tier — Critical (80–100), High (60–79), Medium (40–59), Low (0–39).

- **Configurable Weights** — Per-tenant customization of scoring algorithm factors and thresholds.

- **Custom Scoring Formulas** — Administrators can build custom weighted-average formulas using a visual formula builder. Tokens reference inherent assessment questions, fixed values, or other data points.

- **Auto-Recalculation** — Scores update automatically when assessments complete or remediation progresses.

- **Threshold Notifications** — Alerts when risk scores cross tier boundaries.

- **Risk Breakdown** — Detailed view of how each factor contributes to the overall score.

---

### 3.5 Continuous Monitoring (CM)

**Purpose:** Real-time external monitoring of vendor security and compliance posture using third-party data sources.

**Capabilities:**

- **CM Dashboard** — Two-tab interface: Monitored Vendors and Integration Marketplace.

- **Vendor Monitoring** — Add vendors to continuous monitoring with domain-based tracking. View real-time risk scores, score history trends, and external findings.

- **Connector Framework** — Pluggable architecture for external data sources. Currently supported connectors:
  - **CRT.sh** — SSL/TLS certificate transparency monitoring
  - **Google Dorks** — Public exposure detection via search patterns
  - **Abuse.ch** — Malware database lookups
  - **OTX (AlienVault)** — Threat intelligence feeds
  - **Google Safe Browsing** — Malware and phishing domain checks
  - **Observatory (Mozilla)** — Website security grading
  - **News Monitor** — Media mention tracking
  - **HTML Scraper** — Custom web page monitoring

- **Integration Marketplace** — Browse, connect, and configure data source connectors. Manage API keys and sync frequency per connector.

- **Finding Tracking** — Log security issues, malware detections, and compliance violations discovered by connectors.

- **Score History** — Track and chart vendor security scores over time.

- **Notifications** — Alert users when new findings are detected from monitoring sources.

- **Feature-Gated** — CM is enabled per-tenant. Non-CM tenants cannot access monitoring routes.

---

### 3.6 AI-Powered Document Validation (LLM Validation)

**Purpose:** Automated analysis of compliance documents (e.g., SOC 2 reports) using AI to validate vendor questionnaire responses against uploaded evidence.

**Capabilities:**

- **Document Upload** — Upload compliance documents (PDF) for a given assessment. Documents are parsed, structured, and segmented into logical blocks.

- **Privacy-First Sanitization Pipeline:**
  - PDF metadata stripping
  - Named Entity Recognition (NER) to detect sensitive data (emails, phone numbers, company names, addresses)
  - Sensitive data masking before any text is sent to the AI model
  - Header/footer deduplication

- **AI Analysis** — Each questionnaire response is validated one-by-one against the uploaded document:
  - *found_consistent* — Vendor's answer is supported by the document
  - *found_conflicting* — Vendor's answer contradicts the document (generates a finding)
  - *not_found* — No relevant evidence found in the document

- **Evidence Quotes** — AI extracts verbatim quotes from the document to support its analysis. Hallucination guard verifies quotes actually exist in the source text (fuzzy matching).

- **Finding Generation** — Conflicting results generate findings with severity classification, conflict details, and mapped controls.

- **Two-Pass Verification** — Pass 1 analysis can be verified by Pass 2 for higher confidence.

- **Suggestion Management** — AI suggestions appear on each assessment question. Users can accept or dismiss suggestions. Stale suggestions are cleared on re-run.

- **Progress Tracking** — Real-time progress display during validation runs with per-question status updates.

- **Rate-Limited Processing** — Sequential one-by-one question processing with configurable delays to respect API rate limits.

- **Feature-Gated** — Requires explicit enablement via environment configuration.

---

### 3.7 Reports & Analytics

**Purpose:** Aggregated analytics and visualizations for risk insights, trends, and compliance posture.

**Capabilities:**

- **Risk Heatmap** — Interactive 5×5 matrix (Impact × Likelihood) with color-coded cells showing risk concentration. Hover to see individual risks per cell. Summary cards by risk level.

- **Vendor Risk Trends** — Line charts showing vendor risk score changes over time from continuous monitoring data. Current scores table with progress bars.

- **Assessment Analytics:**
  - Total assessments, average cycle time, overdue count
  - Bottleneck analysis — identifies which workflow stage takes longest (Sent → Started, Started → Submitted, etc.)
  - Monthly completion trend (bar chart, last 12 months)
  - Status distribution breakdown

- **Compliance Coverage:**
  - Coverage rate (questions validated vs total)
  - Consistency rate (consistent vs conflicting findings)
  - Validation results doughnut chart
  - Findings by severity doughnut chart
  - SOC controls coverage table

- **Executive Summary** — Aggregated snapshot of vendor portfolio, risk posture, and assessment metrics. One-click PDF export for board/management reporting.

---

### 3.8 Workflow Automation

**Purpose:** Event-driven automation to reduce manual effort in vendor lifecycle and risk management.

**Capabilities:**

- **Automation Rules** — Create rules with trigger-condition-action pattern:
  - *Triggers:* Assessment overdue, vendor inactive, contract expiring, risk score changed
  - *Conditions:* Field matching with operators (equals, contains, greater than, etc.)
  - *Actions:* Send email, create assessment, send in-app notification, escalate risk, update status

- **Rule Management** — Enable/disable rules, view execution history and count, edit and delete.

- **Lifecycle Automation (Background Jobs):**
  - Auto-reassessment — daily check for vendors due for reassessment
  - Auto-archive — archive vendors inactive for 1+ year
  - User-defined time-based triggers — fire custom rules on schedule

- **Vendor Offboarding** — Structured offboarding workflow:
  - Identify offboarding candidates (inactive for configurable period)
  - Initiate offboarding with exit questionnaire
  - Approval step before finalizing
  - Status transition to "Offboarded" with email notification

---

### 3.9 Notifications & Communication

**Purpose:** Keep users informed of important events across all modules.

**Capabilities:**

- **Multi-Channel Delivery** — Email and in-app notifications.
- **Per-User Preferences** — Users configure notification preferences by category (assessments, risks, reminders, etc.) and channel (email, in-app, or both).
- **Assessment Reminders** — Automated daily reminders for upcoming and overdue assessments.
- **SLA Reminders** — Multi-stage reminders as remediation deadlines approach.
- **Finding Alerts** — Notifications when continuous monitoring discovers new findings.
- **In-Assessment Messaging** — Direct vendor-assessor communication within assessment context.

---

### 3.10 Administration & Configuration

**Purpose:** Platform and tenant-level configuration for administrators.

**Capabilities:**

- **User Management** — Create, edit, deactivate users. Assign roles with granular permission grids. Bulk permission assignment by role.

- **Tenant Management (Super Admin)** — Create and manage tenants with isolated databases. Activate/deactivate tenants. Manage subscription plans and module enablement.

- **Email Settings** — Configure SMTP (host, port, credentials, TLS/SSL). Test email delivery.

- **Scoring Configuration** — Visual formula builder for custom risk scoring. Configure factor weights (industry, data sensitivity, compliance). Map inherent risk questions to scoring tokens.

- **SLA Configuration** — Set remediation deadlines by risk level. Define reminder schedules with custom messages and notification channels. Enable/disable auto-escalation.

- **Custom Attribute Manager** — Define tenant-specific metadata fields. Support for multiple data types. Group attributes by category. Toggle active/inactive.

- **Automation Rules** — Configure event-triggered workflow rules (covered in 3.8).

- **Audit Logs** — Full audit trail of all platform actions. Search and filter by action type, resource, user, status, and date range. View detailed JSON payloads per action.

---

## 4. Platform Features

### 4.1 Multi-Tenancy
- Each organization operates in a fully isolated database environment
- Tenant resolution via request headers
- Master database for tenant metadata, subscription, and system configuration
- Super Admin portal for tenant provisioning and management

### 4.2 Authentication & Security
- Email/password authentication with JWT tokens
- Rate limiting on login (10 attempts/15 min) and registration (5/hour)
- Role-based access control with granular permission checks
- Tenant-scoped data isolation on every API request
- Audit logging of all user actions

### 4.3 User Experience
- **Responsive Design** — Full mobile responsiveness with collapsible sidebar
- **Dark Mode** — System-wide theme toggle persisted to local storage
- **Keyboard Shortcuts** — Quick navigation (G+D = Dashboard, G+V = Vendors, G+A = Assessments, G+R = Risks, G+Q = Questionnaires, G+S = Settings, G+U = Users)
- **Command Palette** — Global search (Ctrl+K / Cmd+K) across vendors, risks, and assessments with keyboard-driven navigation
- **Breadcrumb Navigation** — Consistent navigation context on all pages
- **Loading States** — Spinner indicators during all async operations
- **Confirmation Dialogs** — Safety prompts for destructive actions
- **Toast Notifications** — Contextual success/error/info/warning messages

### 4.4 Data Management
- Pagination and sorting on all list views
- Advanced multi-condition filter builder
- CSV/Excel import (vendors) and PDF export (assessments, executive summary)
- Soft deletes to prevent accidental data loss
- Full timestamp tracking (created, updated, last activity)

### 4.5 Background Automation
| Job | Schedule | Purpose |
|-----|----------|---------|
| Reassessment Check | Daily 2:00 AM | Trigger assessments for vendors with overdue reassessment dates |
| Assessment Reminders | Daily 9:00 AM | Send reminders for upcoming/overdue assessments |
| Remediation SLA Check | Daily 00:05 UTC | Dispatch SLA reminders, auto-escalate overdue remediations |
| Auto-Reassessment | Daily 3:00 AM | Auto-trigger reassessments for annual-cycle vendors |
| Auto-Archive | Daily 4:00 AM | Archive vendors inactive 1+ year |
| User-Defined Triggers | Daily 5:00 AM | Fire tenant-configured automation rules |
| LLM Cleanup | Daily 2:00 AM | Clean up expired validation data |

---

## 5. Landing Page & Onboarding

- **Public Landing Page** — Marketing page with hero section, stats bar, social proof, features grid, how-it-works steps, interactive demo preview, pricing cards, and call-to-action.
- **Registration** — New tenant signup creates the organization and admin user account.
- **Login** — Email/password authentication.
- **Setup Account** — Post-registration account setup flow.
- **Profile** — Self-service profile management (name, email, password, activity stats).

---

## 6. Module Summary

| # | Module | Description |
|---|--------|-------------|
| 1 | Vendor Management | Central vendor registry, lifecycle tracking, bulk import, custom attributes |
| 2 | Assessment Management | Questionnaire-based vendor evaluations with workflow automation |
| 3 | Risk Management | Risk identification, approval, remediation, SLA tracking |
| 4 | Risk Scoring Engine | Algorithmic multi-factor risk scoring with configurable formulas |
| 5 | Continuous Monitoring | External security monitoring via pluggable data source connectors |
| 6 | LLM Validation | AI-powered compliance document analysis with privacy-first design |
| 7 | Reports & Analytics | Risk heatmap, vendor trends, assessment analytics, PDF export |
| 8 | Workflow Automation | Event-driven rules, lifecycle automation, vendor offboarding |
| 9 | Notifications | Multi-channel alerts, reminders, and in-assessment messaging |
| 10 | Administration | User management, tenant management, scoring/SLA/email config, audit logs |

---

*This document reflects the current production state of the Igris TPRM platform as of April 2026.*
