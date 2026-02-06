# Continuous Monitoring Implementation Plan: The "Free Tier" Estate (Layers A-G)

## 1. Executive Summary
This document outlines the strategy to evolve our current **Continuous Monitoring (CM)** module into a production-grade risk rating platform, strictly aligning with the **"High-Level Architecture"** and **"Pipeline Layers"** defined in the `CM tool details.txt`.

**Core Philosophy:**
1.  **Pipeline-Driven**: architecture follows the **Layer 0 (Input) -> Layer 4 (Correlation)** model.
2.  **Decoupled & Pluggable**: Each connector (Layer A-G) is an independent module managed by a **Connector Factory**.
3.  **Dynamic Configuration**: A "Super-Admin" interface manages API keys for the "Plug-and-Play" engine.

---

## 2. High-Level Architecture & Data Flow

We adhere to the **Data Flow Diagram** specified in the design document.

### Data Flow Pipeline (End-to-End)
`Trigger` -> `Asset Discovery` -> `Enrichment` -> `Normalization` -> `Risk Engine` -> `Dashboard`

### Architectural Layers
*   **Layer 0: Input & Triggers** (Scheduler/Event-Based)
*   **Layer 1: Discovery Pipeline** (Finding Assets - Layer A)
*   **Layer 2: Enrichment Pipeline** (Scanning Assets - Layers B, C, D, F)
*   **Layer 3: Normalization** (Standardizing Findings)
*   **Layer 4: Correlation & Scoring** (Calculating Risk - Layer G)

---

## 3. The "Free Tier" Integration Stack (Layers A-G)

We will implement the **MVP Version** using the following free/public APIs, mapping to the **Feature Segregation (A-G)** model.

### Layer A: Attack Surface Discovery (Pipeline Layer 1)
*   **Goal**: Identify subdomains and assets.
*   **Tool**: **crt.sh** (Certificate Transparency Logs).
*   **Alternative**: DNSDumpster (if crt.sh fails).
*   **Implementation**: Query `crt.sh` for wildcards (`%.domain.com`) to build the Asset Inventory.

### Layer B: Vulnerability & Configuration (Pipeline Layer 2A)
*   **Goal**: Detect security misconfigurations.
*   **Tool 1**: **Mozilla Observatory API** (Passive Headers/SSL).
*   **Tool 2**: **Google Safe Browsing** (Malware/Phishing lists).
*   **Implementation**: Passive scan of headers and reputation checks.

### Layer C: Breach & Dark Web (Pipeline Layer 2B)
*   **Goal**: Find leaked credentials.
*   **Tool**: **Google Custom Search (Dorking)**.
*   **Query**: `site:pastebin.com OR site:ghostbin.com "vendor.com"`
*   **Status**: Free MVP solution for "Dark Web" monitoring.

### Layer D: Malware & Botnet (Pipeline Layer 2C)
*   **Goal**: Detect active threat signals.
*   **Tool 1**: **AlienVault OTX (Open Threat Exchange)**.
*   **Tool 2**: **Abuse.ch (URLhaus)**.
*   **Implementation**: Query OTX for pulses and Abuse.ch for active malware distribution.

### Layer E: Compliance Mapping (Enrichment)
*   **Goal**: Map findings to Standards (NIST, ISO).
*   **Tool**: **Internal Rules Engine**.
*   **Implementation**: JSON mapping of `Finding` -> `Control` (e.g., `SSL_FAIL` -> `NIST_PR.DS-2`).

### Layer F: Supply Chain / Vendor Discovery (Pipeline Layer 2D)
*   **Goal**: Identify 4th Party Risk.
*   **Tool**: **HTML Analysis (Scraping)** (Free Alternative to BuiltWith).
*   **Implementation**: Parse homepage HTML for `<script>`/`<link>` tags to identify vendors (e.g., AWS, G-Analytics).

### Layer G: Risk Scoring Engine (Pipeline Layer 4)
*   **Goal**: Transparent, explainable 0-100 Score.
*   **Philosophy**: **Score Explanation Engine**.
*   **Model**:
    *   **Hygiene (A/B)**: 30%
    *   **Threats (C/D)**: 40% (Weighted higher for active threats)
    *   **Impact (F)**: 10%
    *   **History**: 20%
    *   **Decay Factor**: Old findings reduce impact over time.

---

## 4. Implementation Phase Plan

We will build these Pipeline Layers in phases.

### Phase 1: Foundation (Layer 0 & Configuration)
- [ ] **System Config API**: Create `PUT /api/admin/config/keys` for Super Admin API Key management.
- [ ] **Connector Factory**: Refactor `connectorRegistry.js` to enable connectors based on available keys.
- [ ] **Scheduler**: Implement **Layer 0 (Triggers)** for Cron/On-Demand scans.

### Phase 2: Discovery & Hygiene (Pipeline Layers 1 & 2A)
- [ ] **CrtShConnector** (Layer A - Asset Discovery).
- [ ] **ObservatoryConnector** (Layer B - Vulnerability).
- [ ] **SafeBrowsingConnector** (Layer B - Reputation).

### Phase 3: Threat Intelligence (Pipeline Layers 2B & 2C)
- [ ] **OTXConnector** (Layer D - Threat Intel).
- [ ] **GoogleDorkConnector** (Layer C - Breach "Lite").
- [ ] **AbuseChConnector** (Layer D - Malware).

### Phase 4: Intelligence & Scoring (Layers E, F, & Pipeline Layer 4)
- [ ] **HTMLScraperConnector** (Layer F - Supply Chain).
- [ ] **ComplianceMapper** Service (Layer E).
- [ ] **ScoringEngine** Refinement (Layer G - Implementing the Weights & Decay).

---

## 5. Verification Plan

### Automated Verification
- **Unit Tests**: Test each `Connector` class in isolation with mocked API responses.
- **Integration**: Verify `ConnectorFactory` correctly instantiates "Enabled" connectors only.
- **Pipeline**: Verify data flows from `Discovery` -> `Risk Score` update.

### Manual Verification
- **Super Admin UI**: Validate API Key input activates corresponding modules.
- **End-to-End Scan**: Run a scan on `google.com` (or test entity) and verify:
    1. Assets found (Layer A).
    2. Vulnerability data populated (Layer B).
    3. Risk Score calculated (Layer G).
