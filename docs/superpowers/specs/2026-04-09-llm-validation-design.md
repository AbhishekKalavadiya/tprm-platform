# LLM-Based Questionnaire Validation Feature - Design Specification

**Date**: 2026-04-09
**Status**: Draft
**Author**: OpenCode
**Related Implementation Plan**: TBD

---

## 1. Overview

This design specifies a new feature that enables assessors to automatically validate vendor questionnaire responses against uploaded compliance documents (SOC 2 Type 2 reports, ISO 27001 certificates with SoA) using an LLM-based validation system. The feature aims to reduce manual review time, catch gaps between vendor claims and evidence, and ensure consistent evaluation across different assessors.

**Key Requirements**:
- Support PDF, Word (.docx), and Excel documents (≤50MB)
- Provider-agnostic LLM integration (OpenAI, Azure, AWS Bedrock)
- Automatic PII/PHI sanitization with manual assessor review
- Manual trigger of validation (no automatic validation on upload)
- Response-level findings with severity (Critical, High, Medium, Low)
- Editable findings with audit trail
- Retain sanitized documents for 1 year (configurable); expire validation findings after 30 days

---

## 2. Architecture

### 2.1 High-Level Architecture

The design uses a **separate microservice** approach to keep the existing TPRM backend unchanged. The LLM Validation Microservice handles all document sanitization, LLM provider abstraction, and validation logic.

```
┌─────────────────────────────────────────────────────────────────┐
│                 Frontend (React)                            │
│  - AssessmentDetail.tsx (minimal changes)                   │
│  - Calls TPRM Backend for all operations                     │
└─────────────────────────┬───────────────────────────────────┘
                          │ REST API
┌─────────────────────────▼───────────────────────────────────┐
│           Existing TPRM Backend (Unchanged)                 │
│  - Assessment routes, models, services remain as-is         │
│  - Adds proxy endpoints to LLM Microservice:              │
│    POST /assessments/:id/validate-documents ──────┐     │
│    GET  /assessments/:id/preview-sanitized ────┐ │     │
│    POST /assessments/:id/approve-sanitized ───┐ │ │     │
└────────────────────────────────────────────┬──────────┘ │ │     │
                                         │            │ │     │
                          ┌────────────────┼────────────┘ │     │
                          │                │               │     │
                          │    ┌──────────▼─────────┐    │     │
                          │    │ LLM Validation    │    │     │
                          │    │   Microservice     │    │     │
                          │    │  (NEW)           │    │     │
                          │    │                   │    │     │
                          │    │ - Document        │    │     │
                          │    │   Sanitization    │    │     │
                          │    │ - LLM Provider    │    │     │
                          │    │   Abstraction     │    │     │
                          │    │ - Validation      │    │     │
                          │    │   Logic          │    │     │
                          │    │ - Data Store      │    │     │
                          │    └──────────┬─────────┘    │     │
                          │               │               │     │
                          │    ┌──────────▼─────────┐    │     │
                          │    │ File Storage      │    │     │
                          │    │ (shared)          │    │     │
                          │    └───────────────────┘    │     │
                          │                              │     │
┌─────────────────────────▼───────────────────────────▼─────▼─────┐
│               MongoDB (Existing Tenant DBs)                      │
│  - Assessment, Questionnaire models unchanged                    │
│  - Optional: Add references to validation results                │
└───────────────────────────────────────────────────────────────────┘
```

### 2.2 Key Design Principles

1. **Separation of Concerns**: LLM validation complexity lives in microservice, TPRM backend stays clean
2. **Provider Agnostic**: Abstraction layer supports multiple LLM providers via configuration
3. **Security First**: PII/PHI is sanitized before any LLM processing
4. **Tenant Isolation**: All data respects multi-tenant architecture
5. **Stateless Service**: Microservice can be scaled horizontally

---

## 3. Components

### 3.1 TPRM Backend (Minimal Changes)

**New Proxy Routes** (`backend/src/modules/assessments/routes/assessment.routes.js`):

```javascript
// POST /assessments/:id/validate-documents
// Forwards document upload request to LLM service and initiates validation
router.post('/:id/validate-documents', async (req, res) => { ... });

// GET /assessments/:id/preview-sanitized/:docId
// Retrieves sanitized document preview for assessor review
router.get('/:id/preview-sanitized/:docId', async (req, res) => { ... });

// POST /assessments/:id/approve-sanitized/:docId
// Approves sanitized document before LLM analysis
router.post('/:id/approve-sanitized/:docId', async (req, res) => { ... });

// GET /assessments/:id/validate-status
// Polls validation job status
router.get('/:id/validate-status', async (req, res) => { ... });

// GET /assessments/:id/validation-findings
// Retrieves LLM-generated findings
router.get('/:id/validation-findings', async (req, res) => { ... });
```

**No new database models** - TPRM backend can optionally add reference fields to Assessment model for tracking validation state.

---

### 3.2 LLM Validation Microservice (New Service)

**Location**: `llm-validation-service/`

**API Versioning Strategy**:
- All endpoints include `/api/v1/` prefix for versioning
- Breaking changes require incrementing version (e.g., `/api/v2/`)
- Non-breaking additions maintain current version
- Deprecation notices sent 3 months before removing endpoints
- Multiple versions may run in parallel during transition periods

**Technology Stack Note**: 
- The microservice is implemented in **Node.js** for consistency with the TPRM backend
- Microsoft Presidio is primarily a Python library, so it is accessed via a **Python sub-service** (`presidio-subservice`) that provides a simple REST API for PII/PHI detection
- This allows the main Node.js microservice to leverage Presidio's advanced NLP capabilities while maintaining a unified development language for the rest of the system
- Alternative: If Presidio is not required initially, a JavaScript-based regex/spacy approach can be used (less accurate but simpler)

#### 3.2.1 Internal API Endpoints

```javascript
// POST /api/v1/sanitize
// Upload and sanitize compliance documents
// Request: Multipart form with file (PDF, Word, Excel)
// Response: { docId, sanitizedPreviewUrl, maskingMetadata }

// POST /api/v1/validate
// Run LLM validation against questionnaire responses
// Request: { docId, responses: Response[], questionnaire: Questionnaire }
// Response: { jobId, status: 'processing' }

// GET /api/v1/findings/:jobId
// Retrieve validation findings
// Response: { status: 'completed'|'processing', findings: Finding[] }

// DELETE /api/v1/documents/:docId
// Delete temporary documents (manual or expired)

// POST /api/v1/documents/:docId/approve
// Mark sanitized document as approved for validation
// Request: { approved: true }
// Response: { approved: true, readyForValidation: true }
```

#### 3.2.2 Core Services

**DocumentParserService**

**Responsibilities**:
- Parse PDF files using `pdf-parse`
- Parse Word documents using `mammoth`
- Parse Excel files using `node-xlsx`
- Extract text content and document structure
- Handle encrypted/corrupted files gracefully
- **OCR Strategy for Scanned Documents**:
  - Phase 1 (MVP): Skip images/embedded content in PDFs, extract text only from machine-readable layers
  - Phase 2: Integrate OCR (Tesseract.js or cloud OCR service) to extract text from scanned pages or screenshots
  - User warning: Display message when OCR is needed vs. machine-readable text
  - Fallback: Allow user to provide manual transcription if OCR fails

**Methods**:
```javascript
async parsePDF(filePath): Promise<{ text, metadata, structure }>
async parseWord(filePath): Promise<{ text, metadata, structure }>
async parseExcel(filePath): Promise<{ text, metadata, structure }>
async detectFileType(filePath): Promise<'pdf'|'word'|'excel'>
```

**SanitizationService**

**Responsibilities**:
- Use Microsoft Presidio for PII/PHI detection
- Detect entities: names, emails, phone numbers, addresses, SSN, credit cards, IP addresses, URLs, dates
- Replace with placeholders: `[NAME]`, `[EMAIL]`, `[PHONE]`, `[ADDRESS]`, `[SSN]`, `[CREDIT_CARD]`, `[IP_ADDRESS]`, `[URL]`, `[DATE]`
- Generate masking metadata for review
- Preserve document structure for context

**Methods**:
```javascript
async sanitizeDocument(parsedDoc): Promise<{
  sanitizedText: string,
  maskingMetadata: MaskedEntity[],
  statistics: { totalEntities, byType }
}>
async detectPII(text): Promise<DetectedEntity[]>
async replaceWithPlaceholders(text, entities): Promise<string>
```

**LLMProviderService** (Abstraction Layer)

**Responsibilities**:
- Provide unified interface for different LLM providers
- Handle authentication, rate limiting, retries
- Support multiple providers: OpenAI, Azure OpenAI, AWS Bedrock, Anthropic
- Parse LLM responses into structured findings

**Interface**:
```javascript
interface LLMProvider {
  analyze(document: string, responses: Response[]): Promise<Finding[]>
  validateQuestionResponses(question: Question, response: any, document: string): Promise<Finding | null>
  checkContradiction(question, response, document): Promise<Finding | null>
  assessEvidenceSufficiency(question, response, document): Promise<Finding | null>
  mapComplianceControls(question, response, document): Promise<Finding | null>
}
```

**Implementations**:
- `OpenAIProvider`: Uses OpenAI GPT-4 API
- `AzureOpenAIProvider`: Uses Azure OpenAI Service
- `AWSBedrockProvider`: Uses AWS Bedrock with Claude/Haiku models
- Configuration-driven: Selects provider based on `LLM_PROVIDER` environment variable

**ValidationEngine**

**Responsibilities**:
- Construct prompts based on questionnaire and compliance document
- Execute three validation checks:
  1. **Contradiction Check**: Detect direct contradictions between vendor response and document
  2. **Evidence Sufficiency**: Assess quality and specificity of evidence
  3. **Control Mapping**: Map questions to SOC 2/ISO controls and verify coverage
- Generate severity levels: Critical, High, Medium, Low
- Create structured findings with evidence references

**Methods**:
```javascript
async validate(document, responses, questionnaire): Promise<Finding[]>
async buildValidationPrompt(document, question, response): Promise<string>
async assignSeverity(findingType, confidence): Promise<'Critical'|'High'|'Medium'|'Low'>
async generateEvidenceReference(finding, document, context): Promise<string>
```

**Prompt Examples**:

*Contradiction Check Prompt*:
```
You are a compliance analyst reviewing a vendor's questionnaire response against their SOC 2 Type 2 audit report.

Question: Does your organization encrypt data at rest?

Vendor Response: "Yes, we encrypt all data at rest using AES-256 encryption."

SOC 2 Report Excerpt (Sanitized):
"[COMPANY_NAME] implements encryption for all sensitive data stored at rest. Encryption standards are applied to databases,
file systems, and cloud storage. The encryption method used is AES-256 for sensitive data only."

Task: Determine if the vendor's response contradicts the SOC 2 report.

Instructions:
1. Analyze the vendor response against the SOC 2 report excerpt
2. Look for contradictions or overstatements
3. If contradiction exists, identify the specific discrepancy
4. Note that the vendor claims "all data" while the report states "sensitive data only"

Output format (JSON):
{
  "contradiction_found": true,
  "severity": "High",
  "description": "Vendor states all data is encrypted, but SOC 2 report indicates encryption is only applied to sensitive data, not all data.",
  "evidence_reference": "SOC 2 Report, unspecified section"
}
```

*Evidence Sufficiency Assessment Prompt*:
```
You are a compliance analyst evaluating the sufficiency of evidence provided by a vendor.

Question: Describe your incident response process.

Vendor Response: "We have a documented incident response process."

SOC 2 Report Excerpt (Sanitized):
"Incident Response Procedure (IRP): [COMPANY_NAME] maintains a formal incident response process that includes:
1. 24/7 incident response team
2. Triage procedures within 1 hour of notification
3. Root cause analysis within 48 hours
4. Remediation timeline of 7 days for critical incidents
5. Annual tabletop exercises and quarterly testing"

Task: Evaluate if the vendor's response provides sufficient evidence.

Instructions:
1. Assess specificity of the vendor response
2. Compare against SOC 2 report details
3. Determine if response is vague, incomplete, or adequately detailed

Output format (JSON):
{
  "sufficiency_rating": "insufficient",
  "severity": "Medium",
  "description": "Vendor response is vague and lacks specificity. SOC 2 report provides detailed incident response procedures including team availability, timelines, and testing protocols which the response does not reference.",
  "evidence_reference": "SOC 2 Report, Incident Response Procedure section"
}
```

*Control Mapping Prompt*:
```
You are a compliance analyst mapping questionnaire responses to SOC 2 Common Criteria.

Question: Do you maintain an inventory of assets?

Vendor Response: "Yes, we maintain an asset inventory."

SOC 2 Report Excerpt (Sanitized):
"CC6.1: [COMPANY_NAME] maintains an inventory of information assets. The inventory includes:
- Hardware assets (servers, laptops, mobile devices)
- Software assets (applications, databases, operating systems)
- Asset classification (public, internal, confidential)
- Owner assignment for each asset category
- Quarterly review and updates"

Task: Map the question to SOC 2 controls and verify coverage.

Instructions:
1. Identify the relevant SOC 2 control(s)
2. Determine if the SOC 2 report demonstrates implementation
3. Assess the depth of coverage

Output format (JSON):
{
  "control_mapped": true,
  "soc2_controls": ["CC6.1"],
  "severity": "Low",
  "description": "SOC 2 report demonstrates implementation of CC6.1 (Asset Inventory) with comprehensive asset classification and quarterly reviews. Vendor response confirms asset inventory exists.",
  "evidence_reference": "SOC 2 Report, CC6.1 section"
}
```

**DataStoreService**

**Responsibilities**:
- Internal database for microservice
- Store: jobs, sanitized documents, validation findings
- Automatic cleanup of expired records (30 days for findings)
- No persistence of original PII data

**Database Recommendation**:
- **Production**: MongoDB (recommended) - Scalable, matches existing TPRM stack, supports complex queries
- **Development/Testing**: SQLite or in-memory - Simpler setup, no external dependency
- **Rationale**: MongoDB chosen for production to align with TPRM platform infrastructure and handle expected data volume effectively
- Job status tracking for polling

**Data Models**:
```javascript
// Job
{
  _id: ObjectId,
  assessmentId: String,  // Reference to TPRM assessment
  tenantId: String,
  status: 'pending'|'processing'|'completed'|'failed',
  documentId: ObjectId,
  createdAt: Date,
  completedAt: Date,
  error: String
}

// SanitizedDocument
{
  _id: ObjectId,
  originalFileName: String,
  sanitizedFilePath: String,
  maskingMetadata: MaskedEntity[],
  approved: Boolean,
  approvedBy: String,  // Assessor ID
  approvedAt: Date,
  retentionExpiresAt: Date,  // 1 year for documents
  createdAt: Date
}

// ValidationFinding
{
  _id: ObjectId,
  jobId: ObjectId,
  assessmentId: String,
  questionId: String,
  responseId: String,
  findingType: 'contradiction'|'evidence_insufficient'|'control_missing',
  severity: 'Critical'|'High'|'Medium'|'Low',
  description: String,
  evidenceReference: String,  // "Page 15, Section 4.2"
  llmProvider: String,
  llmModel: String,
  status: 'active'|'dismissed'|'modified',
  dismissedBy: String,
  dismissedReason: String,
  modifiedBy: String,
  modifiedSeverity: String,
  createdAt: Date,
  expiresAt: Date  // 30 days for findings
}
```

**ValidationRetentionPolicy**

**Responsibilities**:
- Schedule cleanup jobs for expired documents and findings
- Delete validation findings after 30 days
- Archive or delete sanitized documents (configurable)
- Log cleanup actions for audit

---

### 3.3 Frontend Components

**Location**: `frontend/src/pages/AssessmentDetail.tsx` (enhanced)

#### 3.3.1 New UI Components

**DocumentUploadWithSanitization** (Component)

**Purpose**: Upload SOC 2 Type 2 / ISO 27001 documents and trigger sanitization

**Features**:
- File drop zone with type validation (PDF, DOCX, XLSX)
- File size limit indicator (50MB)
- Upload progress bar
- Real-time status updates during sanitization
- Preview of sanitized document after processing
- Color-coded highlights for masked entities

**Props**:
```typescript
{
  assessmentId: string,
  onSanitized: (docId: string) => void,
  onError: (error: string) => void
}
```

**SanitizationReviewModal** (Modal)

**Purpose**: Display sanitization results for assessor approval before LLM validation

**Features**:
- Side-by-side view: original text vs sanitized (optional)
- List of detected PII/PHI entities with types
- Color-coded entity types (names=red, emails=blue, addresses=green)
- Count statistics: "23 entities detected (12 names, 5 emails, 6 addresses)"
- Approve/Reject buttons
- Manual adjustment option (optional advanced feature)
- Warning if high PII density detected

**Props**:
```typescript
{
  docId: string,
  maskingMetadata: MaskedEntity[],
  onApprove: () => void,
  onReject: () => void,
  onEdit: (metadata: MaskedEntity[]) => void  // Optional
}
```

**ValidationTriggerButton** (Button)

**Purpose**: Allow assessor to manually trigger LLM validation after sanitization approval

**Features**:
- "Validate Questionnaire Responses" button (only visible when sanitized document exists)
- Validation status indicator: Ready, Processing, Completed, Failed
- Disabled during processing with loading spinner
- Click handler initiates validation via TPRM backend

**Props**:
```typescript
{
  assessmentId: string,
  docId: string,
  status: 'ready'|'processing'|'completed'|'failed',
  onTrigger: () => void,
  disabled: boolean
}
```

**ValidationFindingsPanel** (Component)

**Purpose**: Display LLM-generated findings aligned with assessment review workflow

**Features**:
- Group findings by question
- Each finding shows:
  - Question text
  - Vendor's response
  - LLM finding description
  - Evidence reference (section/page from document)
  - Severity badge with color (Critical=red, High=orange, Medium=yellow, Low=blue)
  - Editable severity dropdown
  - Dismiss button with justification textarea
  - Timestamp
- Bulk actions: Dismiss all low severity, Approve all
- Save changes button to persist modifications
- Collapsible sections per question

**Data Structure**:
```typescript
interface Finding {
  _id: string;
  questionId: string;
  questionText: string;
  vendorResponse: any;
  findingType: 'contradiction' | 'evidence_insufficient' | 'control_missing';
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  description: string;
  evidenceReference: string;
  createdAt: Date;
  status: 'active' | 'dismissed' | 'modified';
  dismissedReason?: string;
  modifiedSeverity?: string;
}
```

---

## 4. Data Flow

### 4.1 Complete User Workflow

```
1. Assessor opens assessment in "Under Review" status
   ↓
2. Assessor clicks "Upload Compliance Document" button
   ↓
3. DocumentUploadWithSanitization component shown
   ↓
4. Assessor uploads SOC 2 Type 2 or ISO 27001 document (PDF/Word/Excel)
   ↓
5. Frontend → TPRM Backend: POST /assessments/:id/validate-documents
   ↓
6. TPRM Backend → LLM Microservice: POST /api/v1/sanitize
   ↓
7. LLM Microservice receives file:
   - Detect file type
   - Parse document using appropriate parser
   - Extract text and structure
   - Detect PII/PHI using Presidio
   - Replace entities with placeholders
   - Save sanitized version to shared storage
   - Store masking metadata in internal DB
   - Return: { docId, sanitizedPreviewUrl, maskingMetadata }
   ↓
8. Frontend displays SanitizationReviewModal with preview
   ↓
9. Assessor reviews masked entities (names, emails, etc.)
   ↓
10. Assessor clicks "Approve Sanitization"
   ↓
11. Frontend → TPRM Backend: POST /assessments/:id/approve-sanitized/:docId
   ↓
12. TPRM Backend → LLM Microservice: POST /api/v1/documents/:docId/approve
   ↓
13. LLM Microservice marks document as approved
   ↓
14. Frontend enables ValidationTriggerButton
   ↓
15. Assessor clicks "Validate Questionnaire Responses"
   ↓
16. Frontend → TPRM Backend: POST /assessments/:id/validate-documents { docId }
   ↓
17. TPRM Backend fetches questionnaire responses from tenant DB
   ↓
18. TPRM Backend → LLM Microservice: POST /api/v1/validate { docId, responses, questionnaire }
   ↓
19. LLM Microservice:
   - Retrieve sanitized document
   - For each response:
     - Build validation prompt
     - Call LLM provider API (contradiction check, evidence check, control mapping)
     - Parse LLM response into structured finding
   - Store findings in internal DB with 30-day expiration
   - Return: { jobId, status: 'processing' }
   ↓
 20. Frontend polls TPRM Backend every 5 seconds:
    GET /assessments/:id/validate-status
    Note: Polling is used for MVP implementation due to simplicity. Future iterations should implement WebSockets or Server-Sent Events for real-time updates to reduce server load and improve UX.
   ↓
21. TPRM Backend → LLM Microservice: GET /api/v1/findings/:jobId
   ↓
22. When status = 'completed':
   - LLM Microservice returns: { status: 'completed', findings: [] }
   ↓
23. Frontend displays ValidationFindingsPanel with findings
   ↓
24. Assessor reviews findings:
   - Reads finding descriptions and evidence references
   - Modifies severity if needed
   - Dismisses findings with justification
   ↓
25. Assessor clicks "Save Findings"
   ↓
26. Frontend → TPRM Backend: Updates assessment with modified findings
   ↓
27. Assessor completes assessment review and submits
   ↓
28. After 30 days: ValidationRetentionPolicy automatically expires findings
   ↓
29. Sanitized documents retained for 1 year unless manually deleted
```

### 4.2 Key Data Transfers

**Document Upload Transfer**:

```
Frontend → TPRM Backend
Method: POST /assessments/:id/validate-documents
Content-Type: multipart/form-data
Body: { file: File }

TPRM Backend → LLM Microservice
Method: POST /api/v1/sanitize
Content-Type: multipart/form-data
Body: { file: File, assessmentId: string }

Response (LLM Microservice → TPRM Backend → Frontend):
{
  "success": true,
  "data": {
    "docId": "550e8400-e29b-41d4-a716-446655440000",
    "sanitizedPreviewUrl": "/uploads/sanitized/doc_123.pdf",
    "maskingMetadata": [
      { "original": "John Doe", "masked": "[NAME]", "type": "PERSON", "position": 45 },
      { "original": "john@acme.com", "masked": "[EMAIL]", "type": "EMAIL", "position": 78 }
    ],
    "statistics": {
      "totalEntities": 23,
      "byType": { "PERSON": 12, "EMAIL": 5, "PHONE_NUMBER": 3, "ADDRESS": 3 }
    }
  }
}
```

**Sanitization Approval Transfer**:

```
Frontend → TPRM Backend
Method: POST /assessments/:id/approve-sanitized/:docId
Body: { approved: true }

TPRM Backend → LLM Microservice
Method: POST /api/v1/documents/:docId/approve
Body: { approved: true }

Response:
{
  "success": true,
  "data": {
    "approved": true,
    "readyForValidation": true
  }
}
```

**Validation Request Transfer**:

```
Frontend → TPRM Backend
Method: POST /assessments/:id/validate-documents
Body: { docId: "550e8400-e29b-41d4-a716-446655440000" }

TPRM Backend
1. Fetches assessment with responses from tenant DB
2. Fetches questionnaire details
3. Constructs payload:

TPRM Backend → LLM Microservice
Method: POST /api/v1/validate
Body: {
  "docId": "550e8400-e29b-41d4-a716-446655440000",
  "assessmentId": "assessment_123",
  "tenantId": "tenant_456",
  "responses": [
    {
      "questionId": "Q1",
      "answer": "Yes",
      "text": "We implement encryption at rest",
      "score": 5
    },
    // ... more responses
  ],
  "questionnaire": {
    "title": "SOC 2 Type 2 Assessment",
    "type": "SIG Lite",
    "questions": [ ... ]
  }
}

Response:
{
  "success": true,
  "data": {
    "jobId": "job_789",
    "status": "processing"
  }
}
```

**Findings Retrieval Transfer**:

```
Frontend → TPRM Backend (polling)
Method: GET /assessments/:id/validate-status
Query: ?jobId=job_789

TPRM Backend → LLM Microservice
Method: GET /api/v1/findings/:jobId

Processing Response:
{
  "success": true,
  "data": {
    "status": "processing",
    "progress": 0.4,
    "message": "Analyzing question 15 of 38"
  }
}

Completed Response:
{
  "success": true,
  "data": {
    "status": "completed",
    "findings": [
      {
        "_id": "finding_1",
        "questionId": "Q15",
        "responseId": "response_15",
        "findingType": "contradiction",
        "severity": "High",
        "description": "Vendor response states 'Yes, we encrypt data at rest' but SOC 2 report (Section 4.2, Page 15) indicates encryption is only applied to 'sensitive' data, not all data as implied by the response.",
        "evidenceReference": "SOC 2 Report, Page 15, Section 4.2",
        "llmProvider": "openai",
        "llmModel": "gpt-4",
        "createdAt": "2026-04-09T10:30:00Z"
      },
      // ... more findings
    ],
    "summary": {
      "total": 5,
      "bySeverity": { "Critical": 0, "High": 2, "Medium": 2, "Low": 1 },
      "byType": { "contradiction": 3, "evidence_insufficient": 2 }
    }
  }
}
```

---

## 5. Error Handling

### 5.1 Error Categories & Strategies

**Document Upload Errors**

| Error | HTTP Status | Strategy |
|-------|-------------|-----------|
| File too large (>50MB) | 400 | Return error with message, show max size indicator |
| Invalid file type | 400 | Return 400 with supported types list (PDF, DOCX, XLSX) |
| Corrupted/unparseable file | 400 | Return 400 with specific parsing error, allow reupload |
| Storage quota exceeded | 507 | Alert admin, show storage space to user |
| Network timeout | 408 | Retry 3 times with exponential backoff, then fail |

**Sanitization Errors**

| Error | Strategy |
|-------|-----------|
| Presidio service failure | Fall back to basic regex patterns for common PII (email, phone, SSN) |
| Memory limit exceeded (large file) | Process in chunks, warn user of partial sanitization |
| Timeout (>2 min) | Return partial results with warning, allow user to proceed |
| Database write failure | Retry 3 times, then alert admin and fail gracefully |
| File system error | Log full error, return 500 with retry option |

**LLM API Errors**

| Error | Strategy |
|-------|-----------|
| Rate limit exceeded (429) | Implement exponential backoff (1s, 2s, 4s, 8s), queue request, notify user of delay |
| Authentication failure (401) | Immediately alert admin, stop validation, show maintenance message to user |
| Invalid API response | Retry with different prompt variation (up to 3 times) |
| Timeout (>5 min) | Set 5-minute timeout, return partial findings with warning, suggest retry |
| Insufficient quota | Alert admin, show "validation unavailable" message to users |
| Model not available | Failover to backup model or provider if configured |

**Network Errors**

| Error | Strategy |
|-------|-----------|
| LLM microservice unreachable | Gracefully degrade, show "LLM service temporarily unavailable" message, allow manual review |
| Intermittent failures | Automatic retry with circuit breaker (open after 5 failures) |
| Complete outage | Cache last known status, show offline mode, enable contact support workflow |
| DNS resolution failure | Use fallback endpoint, alert admin of infrastructure issue |

**User-Initiated Errors**

| Error | Strategy |
|-------|-----------|
| User cancels validation | Stop LLM processing (if possible), cleanup resources, allow restart |
| Modify findings during processing | Wait for completion, then apply changes with timestamp |
| Access denied (wrong permissions) | Check RBAC, show appropriate error: "Only assessors can trigger validation" |
| Document approval rejected | Allow user to upload alternative document or adjust sanitization settings |

### 5.2 Error Recovery

**Logging Strategy**:
- All errors logged with full context (user ID, assessment ID, document ID, timestamp)
- Structured JSON logging for easy parsing
- Error severity levels: ERROR, WARN, INFO
- Stack traces included in development mode only

**User-Facing Error Messages**:
- Clear, actionable messages
- No technical jargon
- Always include recovery option (retry, contact support, proceed without validation)
- Consistent with existing TPRM error patterns

**Recovery Options**:
- **Retry**: Automatic retry for transient errors, manual retry for user-facing errors
- **Contact Support**: Opens support ticket template with error context pre-filled
- **Proceed Without Validation**: Allows assessor to complete review manually if LLM validation fails

**Admin Alerts**:
- Critical errors trigger immediate alerts (email, Slack, or pager)
- Warning errors accumulate and alert after threshold (e.g., 10 failures in 1 hour)
- Include metrics: failure rate, error type distribution, affected users

---

## 6. Testing Strategy

### 6.1 Unit Tests

**Document Parser Tests**

```javascript
describe('DocumentParserService', () => {
  it('should parse PDF with tables correctly');
  it('should parse PDF with multi-column layouts');
  it('should parse PDF with embedded images (skip images, extract text)');
  it('should parse Word document with formatting');
  it('should parse Word document with tables');
  it('should parse Excel with multiple sheets');
  it('should handle encrypted PDF files');
  it('should throw error for corrupted files');
  it('should throw error for empty files');
  it('should detect file type correctly');
});
```

**Sanitization Tests**

```javascript
describe('SanitizationService', () => {
  it('should detect person names with high accuracy');
  it('should detect email addresses (standard formats)');
  it('should detect phone numbers (various formats)');
  it('should detect US addresses');
  it('should detect SSN numbers (formatted and unformatted)');
  it('should detect credit card numbers (various formats)');
  it('should detect IP addresses (IPv4 and IPv6)');
  it('should detect URLs (http, https, ftp)');
  it('should replace detected entities with correct placeholders');
  it('should preserve document structure');
  it('should generate accurate masking metadata');
  it('should handle edge cases: fake names, abbreviations');
  it('should handle international formats (non-US addresses, phone numbers)');
  it('should fall back to regex patterns if Presidio fails');
});
```

**LLM Provider Tests** (with mocked API)

```javascript
describe('LLMProviderService', () => {
  it('should construct correct prompt for contradiction check');
  it('should construct correct prompt for evidence sufficiency');
  it('should construct correct prompt for control mapping');
  it('should parse LLM response into structured finding');
  it('should handle rate limit errors with exponential backoff');
  it('should retry on transient failures');
  it('should fail after max retries on persistent failures');
  it('should assign correct severity based on finding type');
  it('should generate accurate evidence references');
});
```

**Validation Engine Tests**

```javascript
describe('ValidationEngine', () => {
  it('should detect contradiction when response says Yes but document says No');
  it('should detect contradiction when response overstates evidence');
  it('should assess evidence sufficiency correctly');
  it('should flag weak or vague responses');
  it('should map questions to SOC 2 controls correctly');
  it('should verify control coverage in document');
  it('should generate findings for all three validation types');
  it('should handle empty or invalid responses');
  it('should handle documents with no relevant sections');
});
```

### 6.2 Integration Tests

**Full Workflow Tests**

```javascript
describe('Integration: Full Validation Workflow', () => {
  it('should complete workflow: Upload → Sanitize → Approve → Validate → Findings');
  it('should validate SOC 2 Type 2 document end-to-end');
  it('should validate ISO 27001 certificate + SoA end-to-end');
  it('should handle Word documents correctly');
  it('should handle Excel documents correctly');
  it('should reject documents from non-assessors');
  it('should allow vendors to upload but not trigger validation');
  it('should allow assessor modification of findings');
  it('should expire findings after 30 days');
  it('should retain sanitized documents for 1 year');
});
```

**Cross-Service Tests**

```javascript
describe('Integration: TPRM Backend ↔ LLM Microservice', () => {
  it('should handle successful proxy requests');
  it('should handle microservice unreachable errors');
  it('should handle timeout errors');
  it('should retry on intermittent failures');
  it('should validate proxy authentication');
  it('should propagate errors correctly to frontend');
  it('should handle concurrent validation requests');
});
```

### 6.3 End-to-End Tests

**User Journey Tests**

```javascript
describe('E2E: Assessor Workflow', () => {
  it('should allow assessor to upload SOC 2 report, review sanitization, trigger validation, review findings');
  it('should allow assessor to dismiss findings with justification');
  it('should allow assessor to modify severity of findings');
  it('should show validation progress to user');
  it('should handle validation failure gracefully');
});

describe('E2E: Vendor Experience', () => {
  it('should allow vendor to upload compliance document');
  it('should show vendor sanitization status but hide validation controls');
  it('should not allow vendor to trigger validation');
});

describe('E2E: Admin Experience', () => {
  it('should allow admin to view all validation jobs');
  it('should allow admin to monitor LLM service health');
  it('should allow admin to configure LLM provider');
});
```

**Performance Tests**

```javascript
describe('Performance', () => {
  it('should sanitize 10MB PDF in <30 seconds');
  it('should sanitize 50MB PDF in <2 minutes');
  it('should validate 20-question assessment in <3 minutes');
  it('should validate 100-question assessment in <10 minutes');
  it('should handle 5 concurrent validations without degradation');
  it('should maintain sub-second API response times for polling');
});
```

### 6.4 Security Tests

**PII Leakage Tests**

```javascript
describe('Security: PII Protection', () => {
  it('should never store original PII in microservice database');
  it('should ensure masking metadata does not contain sensitive data');
  it('should delete temporary files after processing');
  it('should not log original PII in error messages');
  it('should verify expired findings are deleted from database');
});
```

**Access Control Tests**

```javascript
describe('Security: Access Control', () => {
  it('should prevent vendors from triggering validation');
  it('should allow only assessors and admins to trigger validation');
  it('should enforce tenant isolation (cannot access other tenant documents)');
  it('should validate JWT tokens on all requests');
  it('should prevent document access after sanitization approval rejection');
});
```

**Input Validation Tests**

```javascript
describe('Security: Input Validation', () => {
  it('should reject files larger than 50MB');
  it('should reject unsupported file types');
  it('should sanitize malicious filenames');
  it('should validate assessment ID format');
  it('should prevent SQL injection in document text');
  it('should prevent XSS in findings output');
});
```

---

## 7. Configuration & Environment Variables

### 7.1 LLM Microservice Configuration (.env)

```bash
# =============================================================================
# LLM Validation Microservice Configuration
# =============================================================================

# Server Configuration
LLM_SERVICE_PORT=5003
LLM_SERVICE_HOST=localhost
NODE_ENV=development

# =============================================================================
# LLM Provider Configuration
# =============================================================================
# Options: openai, azure, aws, anthropic
LLM_PROVIDER=openai

# OpenAI Configuration
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-4
OPENAI_MAX_TOKENS=4096
OPENAI_TEMPERATURE=0.3

# Azure OpenAI Configuration
AZURE_OPENAI_API_KEY=...
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4
AZURE_OPENAI_API_VERSION=2024-02-15-preview

# AWS Bedrock Configuration
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
AWS_BEDROCK_MODEL_ID=anthropic.claude-3-sonnet-20240229-v1:0

# Anthropic Configuration
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-3-sonnet-20240229

# =============================================================================
# Presidio Configuration (PII/PHI Detection)
# =============================================================================
# SpaCy model for NER (Named Entity Recognition)
PRESIDIO_ANALYZER_MODEL=en_core_web_sm
PRESIDIO_ANONYMIZER_MODEL=spacy

# Detection thresholds (0.0 - 1.0)
PRESIDIO_DEFAULT_CONFIDENCE=0.85
PRESIDIO_NAME_CONFIDENCE=0.90
PRESIDIO_EMAIL_CONFIDENCE=0.95
PRESIDIO_PHONE_CONFIDENCE=0.90
PRESIDIO_ADDRESS_CONFIDENCE=0.85
PRESIDIO_SSN_CONFIDENCE=0.95
PRESIDIO_CREDIT_CARD_CONFIDENCE=0.90

# =============================================================================
# Document Processing Configuration
# =============================================================================
MAX_FILE_SIZE_MB=50
SUPPORTED_FILE_TYPES=pdf,docx,xlsx
PDF_PARSE_TIMEOUT_MS=120000
WORD_PARSE_TIMEOUT_MS=120000
EXCEL_PARSE_TIMEOUT_MS=120000

# =============================================================================
# Storage Configuration
# =============================================================================
# Option 1: Local storage (shared with TPRM backend)
LOCAL_STORAGE_PATH=../uploads
SANITIZED_FILE_PATH=../uploads/sanitized

# Option 2: Cloud storage (AWS S3, Azure Blob)
# AWS_S3_BUCKET=llm-validation-docs
# AWS_S3_REGION=us-east-1
# AZURE_STORAGE_ACCOUNT=...
# AZURE_STORAGE_CONTAINER=...

# =============================================================================
# Retention Policy Configuration
# =============================================================================
SANITIZED_FILE_RETENTION_DAYS=365
VALIDATION_FINDINGS_RETENTION_DAYS=30
CLEANUP_SCHEDULE_CRON=0 2 * * *  # Daily at 2 AM

# =============================================================================
# Database Configuration (Microservice Internal)
# =============================================================================
LLM_SERVICE_DB_URL=mongodb://localhost:27017/llm-validation-service
LLM_SERVICE_DB_NAME=llm_validation_service

# =============================================================================
# Security Configuration
# =============================================================================
API_SECRET_KEY=your-super-secret-api-key-change-in-production
JWT_SECRET=your-jwt-secret-change-in-production
ENCRYPTION_KEY=your-32-character-encryption-key

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# =============================================================================
# Rate Limiting Configuration
# =============================================================================
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100

# Per-tenant rate limiting (prevent resource monopolization)
RATE_LIMIT_PER_TENANT=true
RATE_LIMIT_PER_TENANT_MAX_REQUESTS=20  # Max 20 validations per tenant per 15 minutes

# =============================================================================
# Logging Configuration
# =============================================================================
LOG_LEVEL=info  # error, warn, info, debug
LOG_FORMAT=json
LOG_FILE_PATH=./logs/llm-validation.log

# =============================================================================
# Monitoring Configuration
# =============================================================================
HEALTH_CHECK_ENABLED=true
METRICS_ENABLED=true
METRICS_PORT=9090
```

### 7.2 TPRM Backend Configuration (updates to existing .env)

```bash
# =============================================================================
# LLM Microservice Integration
# =============================================================================
LLM_VALIDATION_SERVICE_URL=http://localhost:5003
LLM_VALIDATION_API_KEY=shared-secret-key

# Optional: Override default validation timeout (milliseconds)
LLM_VALIDATION_TIMEOUT_MS=300000  # 5 minutes

# Optional: Enable/disable LLM validation feature
LLM_VALIDATION_FEATURE_ENABLED=true
```

---

## 8. Deployment Considerations

### 8.1 LLM Microservice Deployment

**Repository Structure**:
```
llm-validation-service/
├── src/
│   ├── routes/
│   │   └── api.routes.js
│   ├── services/
│   │   ├── DocumentParserService.js
│   │   ├── SanitizationService.js
│   │   ├── LLMProviderService.js
│   │   ├── ValidationEngine.js
│   │   ├── DataStoreService.js
│   │   └── ValidationRetentionPolicy.js
│   ├── models/
│   │   ├── Job.js
│   │   ├── SanitizedDocument.js
│   │   └── ValidationFinding.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── rateLimiter.js
│   └── server.js
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── package.json
├── .env.example
└── README.md
```

**Deployment Options**:

1. **Docker Container** (Recommended):
   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY package*.json ./
   RUN npm install --production
   COPY src ./src
   EXPOSE 5003
   CMD ["node", "src/server.js"]
   ```

2. **Process Manager** (PM2 for production):
   ```javascript
   // ecosystem.config.js
   module.exports = {
     apps: [{
       name: 'llm-validation-service',
       script: 'src/server.js',
       instances: 'max',
       exec_mode: 'cluster',
       env: {
         NODE_ENV: 'production',
         PORT: 5003
       }
     }]
   };
   ```

3. **Serverless** (AWS Lambda / Azure Functions):
   - Possible for validation endpoints
   - Document sanitization may exceed timeout limits
   - Not recommended for initial implementation

**Scaling Strategy**:
- **Horizontal Scaling**: Microservice is stateless (except temporary storage)
- **Load Balancer**: Use existing TPRM load balancer or Nginx
- **Auto-scaling**: Scale based on CPU utilization or queue length
- **Circuit Breaker**: Protect microservice from overload

### 8.2 Storage Strategy

**Production Storage: Cloud Storage (Required)**

For production deployments, cloud storage is required due to:
- Containerized environments (Docker, Kubernetes) where local storage is ephemeral
- Horizontal scaling needs (multiple microservice instances)
- Redundancy and backup requirements
- CDN support for faster document access

**Supported Cloud Storage Providers**:

1. **AWS S3** (Recommended):
   - Store documents in private S3 bucket
   - Use presigned URLs for secure uploads/downloads
   - S3 event notifications for processing triggers
   - S3 server-side encryption (SSE-S3 or SSE-KMS)

2. **Azure Blob Storage**:
   - Store documents in private container
   - Use Shared Access Signatures (SAS) for secure access
   - Azure Blob events for processing triggers
   - Azure encryption at rest (Microsoft-managed or customer-managed keys)

3. **Google Cloud Storage**:
   - Store documents in private bucket
   - Use signed URLs for secure access
   - Cloud Storage triggers for processing
   - Google-managed encryption keys

**Development Storage: Local Storage**

For local development only:
- Shared `/uploads` directory between TPRM backend and LLM microservice
- Simple, no additional costs
- Not suitable for production or containerized environments

**Document Access Flow**:
```
Frontend → TPRM Backend → Generate presigned URL (S3) → Frontend uploads directly to S3
                    ↓
                 S3 event triggers → LLM Microservice
                    ↓
            LLM Microservice downloads from S3
                    ↓
            Sanitizes and uploads back to S3
                    ↓
            Returns S3 URL to TPRM Backend
```

### 8.3 Monitoring & Observability

**Health Checks**:

```javascript
// GET /health
{
  "status": "healthy",
  "timestamp": "2026-04-09T10:00:00Z",
  "checks": {
    "database": "up",
    "storage": "accessible",
    "llm_provider": "reachable",
    "presidio": "loaded"
  },
  "version": "1.0.0"
}
```

**Metrics to Track**:

| Metric | Description | Alert Threshold |
|--------|-------------|------------------|
| Sanitization Time | Time to sanitize documents | >2 min for 50MB file |
| Validation Time | Time to validate questionnaire | >10 min for 100 questions |
| LLM API Cost | Total cost of LLM calls | $100/day |
| Error Rate | Failed validations / total | >5% |
| API Rate Limit | Rate limit hits | 10/hour |
| Queue Length | Pending validations | >50 jobs |

**Monitoring Tools**:
- **Prometheus**: Metrics collection
- **Grafana**: Metrics visualization
- **Sentry**: Error tracking
- **CloudWatch**: AWS infrastructure monitoring
- **DataDog**: APM and infrastructure

**Alert Channels**:
- Email: admin@tprm-platform.com
- Slack: #llm-validation-alerts
- PagerDuty: Critical errors only

---

## 9. Security Considerations

### 9.1 PII/PHI Protection

**Data Sanitization**:
- Original documents never stored in LLM microservice database
- Only sanitized text sent to LLM providers
- Masking metadata stored without original values (only positions and types)
- Encryption at rest for microservice database (AES-256)
- Encryption at rest for stored sanitized documents:
  - AWS S3: Use SSE-S3 (server-side) or SSE-KMS (KMS-managed keys)
  - Azure Blob: Use Microsoft-managed keys or customer-managed keys
  - Development local storage: Encrypt files using AES-256 before storing

**Data Retention**:
- Sanitized documents retained for 1 year (configurable)
- Validation findings auto-delete after 30 days
- Manual deletion option for assessors
- Audit trail preserved even after data deletion

**Audit Logging**:
- All sanitization actions logged (who, when, which document)
- All validation requests logged (assessment, user, timestamp)
- All finding modifications logged (who changed, what changed, why)
- Logs retained per TPRM platform audit policy

### 9.2 Access Control

**Role-Based Permissions**:

| Role | Can Upload | Can Sanitize | Can Validate | Can Findings |
|------|-------------|---------------|----------------|----------------|
| Administrator | Yes | Yes | Yes | Yes |
| Risk Manager | Yes | Yes | Yes | Yes |
| Assessor | Yes | Yes | Yes | Yes |
| Approver | Yes | No | No | View only |
| Collaborator | No | No | No | No |
| Vendor | Yes | Yes | No | No |

**Tenant Isolation**:
- All documents and findings tenant-scoped
- Cross-tenant access prevented by middleware
- Database queries include tenant ID filter

**API Security**:
- JWT authentication for all endpoints
- API secret key for TPRM backend → LLM microservice communication
- Rate limiting per tenant
- HTTPS required in production

### 9.3 LLM Provider Security

**API Key Management**:
- Keys stored in environment variables, never committed to code
- Regular rotation recommended
- Different keys for different environments (dev/staging/prod)
- Usage monitoring to detect compromise

**Prompt Injection Protection**:
- Validate all prompt inputs
- Sanitize user-provided text before including in prompts
- Use structured prompts to minimize injection risk

**Output Validation**:
- Validate LLM responses against schema
- Sanitize findings output to prevent XSS
- Limit response size to prevent denial-of-service

---

## 10. Success Criteria

### 10.1 Functional Requirements

- [ ] Users can upload SOC 2 Type 2, ISO 27001 certificates, and SoA documents (PDF, DOCX, XLSX, ≤50MB)
- [ ] System automatically detects and masks PII/PHI using Microsoft Presidio
- [ ] Assessors can review sanitization results before approval
- [ ] Assessors can trigger LLM validation manually after sanitization approval
- [ ] System validates questionnaire responses against sanitized documents
- [ ] System generates response-level findings with severity (Critical, High, Medium, Low)
- [ ] Findings include evidence references (page/section from document)
- [ ] Assessors can modify severity or dismiss findings with justification
- [ ] Validation results are tenant-isolated
- [ ] Vendors can upload documents but cannot trigger validation
- [ ] Sanitized documents retained for 1 year (configurable)
- [ ] Validation findings expire after 30 days

### 10.2 Non-Functional Requirements

- [ ] Document sanitization completes within 2 minutes for 50MB files
- [ ] LLM validation completes within 10 minutes for 100-question assessments
- [ ] System handles 50MB file uploads without timeout
- [ ] No PII/PHI is sent to LLM providers or stored in logs
- [ ] 99.9% uptime for LLM validation service
- [ ] Error rate <5% for validation requests
- [ ] Support at least 10 concurrent validations (configurable via MAX_CONCURRENT_VALIDATIONS env var)
- [ ] Maximum concurrent validations: 20 (to prevent resource exhaustion)
- [ ] Provider-agnostic LLM integration (OpenAI, Azure, AWS, Anthropic)
- [ ] All actions logged for audit compliance

### 10.3 User Experience Goals

- [ ] Assessors save 50%+ time on questionnaire review (measured via comparison study)
- [ ] 90%+ of assessors find validation findings helpful (survey)
- [ ] Sanitization review takes <2 minutes per document
- [ ] Validation progress clearly visible to users
- [ ] Error messages are clear and actionable
- [ ] Feature works seamlessly within existing assessment workflow

### 10.4 Business Objectives

- [ ] Reduce manual review workload by 40% (tracked via assessment completion time)
- [ ] Improve consistency of assessor evaluations (measured via finding variance)
- [ ] Detect 80%+ of actual contradictions between responses and evidence
- [ ] Achieve 85%+ accuracy for PII/PHI detection
- [ ] Maintain LLM costs under acceptable budget per assessment (to be defined after pilot testing with actual token usage)

---

## 11. Open Questions & Risks

### 11.1 Open Questions

1. **LLM Provider Selection**: Which provider should be used for initial implementation? (OpenAI GPT-4 is recommended for best performance)
2. **Cost Budget**: What is the acceptable cost per assessment for LLM validation? (To be determined after pilot testing with actual token usage)
3. **Presidio Deployment Strategy**: Should the Python Presidio service be deployed as a separate microservice or integrated into a hybrid Node.js + Python architecture?
4. **Language Support**: Do we need to support non-English documents in the first release?
5. **Fine-tuning**: Should we fine-tune the LLM on past assessment data for better accuracy?

### 11.2 Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|-------|-------------|---------|------------|
| PII/PHI detection accuracy insufficient | Medium | High | Start with conservative thresholds, allow manual assessor review, continuously improve Presidio models |
| LLM provider downtime | Low | High | Implement failover to backup provider, show graceful degradation |
| LLM costs exceed budget | Medium | Medium | Monitor costs daily, set budget alerts, implement caching |
| Validation results inconsistent | Medium | High | Standardize prompts, use deterministic temperature, A/B test providers |
| Large files timeout | Medium | Medium | Process in chunks, increase timeout limits, implement progress indicators |
| False positives in findings | High | Medium | Allow assessor override/dismiss, track user feedback, iterate on prompts |
| Compliance document formats vary | High | Medium | Support multiple formats, test with real-world documents, handle parsing errors gracefully |

---

## 12. Timeline & Milestones

### 12.1 Implementation Phases

**Phase 1: Foundation (Weeks 1-2)**
- Set up LLM microservice project structure
- Implement document parsing (PDF, Word, Excel)
- Implement basic PII detection using regex patterns
- Set up database models (Job, SanitizedDocument)
- Create API endpoints for document upload and sanitization

**Phase 2: Sanitization (Weeks 3-4)**
- Integrate Microsoft Presidio for PII/PHI detection
- Implement placeholder replacement logic
- Create sanitization review modal in frontend
- Add sanitization approval workflow
- Implement manual PII adjustment (optional)
- Write unit and integration tests for sanitization

**Phase 3: LLM Integration (Weeks 5-6)**
- Implement LLM provider abstraction layer
- Integrate OpenAI GPT-4 API
- Build validation prompts for contradiction check
- Build validation prompts for evidence sufficiency
- Build validation prompts for control mapping
- Create validation engine to orchestrate checks

**Phase 4: Validation Logic (Weeks 7-8)**
- Implement contradiction detection logic
- Implement evidence sufficiency assessment
- Implement control mapping logic
- Create severity assignment algorithm
- Generate evidence references
- Store findings in microservice database
- Implement 30-day retention policy

**Phase 5: Frontend Integration (Weeks 9-10)**
- Create DocumentUploadWithSanitization component
- Create SanitizationReviewModal component
- Create ValidationTriggerButton component
- Create ValidationFindingsPanel component
- Integrate with existing AssessmentDetail page
- Implement validation status polling
- Add finding modification UI

**Phase 6: Testing & QA (Weeks 11-12)**
- Write comprehensive unit tests
- Write integration tests
- Write E2E tests
- Perform security testing
- Load testing with 50MB files
- User acceptance testing with real assessors
- Bug fixes and refinement

**Phase 7: Deployment (Week 13)**
- Deploy LLM microservice to production
- Configure environment variables
- Set up monitoring and alerts
- Train assessors on new feature
- Gradual rollout to production users
- Monitor metrics and gather feedback

### 12.2 Milestones

- [ ] **M1: MVP Ready** (Week 8) - LLM validation working with SOC 2 reports
- [ ] **M2: Frontend Integration Complete** (Week 10) - Full UI workflow implemented
- [ ] **M3: QA Complete** (Week 12) - All tests passing, bugs resolved
- [ ] **M4: Production Launch** (Week 13) - Feature available to all users
- [ ] **M5: Optimization** (Week 16) - Performance tuning based on production metrics

### 12.3 Additional Considerations for Implementation

**Internationalization Strategy** (Future Enhancement):
- Initial release supports English documents only
- Phase 2 (Future): Add support for multilingual documents
- Approach:
  - Use language detection (e.g., franc, langdetect) before sanitization
  - Select appropriate Presidio model for the detected language
  - Use multilingual LLM models (GPT-4 supports 26+ languages)
  - Store language metadata with documents for analytics

**API Versioning Implementation**:
- Start with `/api/v1/` from day one
- Document breaking changes and provide migration guides
- Maintain backward compatibility for at least one version
- Use semantic versioning (e.g., 1.0.0, 1.1.0, 2.0.0)

**Monitoring for Cost Tracking**:
- Track token usage per validation request
- Calculate cost per assessment based on token consumption
- Set up budget alerts when approaching cost thresholds
- Dashboard view for administrators showing:
  - Total LLM cost per month
  - Cost per assessment (average, median, range)
  - Token usage trends over time
  - Cost by tenant (if multi-tenant licensing applies)

**Caching Strategy** (Optimization Phase):
- Cache common questionnaires to avoid repeated LLM calls
- Cache validated findings for repeated assessments (with same documents)
- Cache duration: 7 days for questionnaire text, 24 hours for findings
- Invalidation: Automatic when documents or questionnaires change

---

## 13. Appendix

### 13.1 Glossary

- **PII**: Personally Identifiable Information (names, emails, phone numbers, addresses)
- **PHI**: Protected Health Information (SSN, medical records, health data)
- **SOC 2**: Service Organization Control Type 2 audit report
- **ISO 27001**: International standard for information security management
- **SoA**: Statement of Applicability (document showing security controls)
- **LLM**: Large Language Model (GPT-4, Claude, etc.)
- **Presidio**: Microsoft's open-source PII detection and anonymization library
- **TPRM**: Third-Party Risk Management

### 13.2 References

- [Microsoft Presidio Documentation](https://microsoft.github.io/presidio/)
- [OpenAI API Documentation](https://platform.openai.com/docs)
- [AWS Bedrock Documentation](https://docs.aws.amazon.com/bedrock/)
- [SOC 2 Framework](https://www.aicpa.org/soc4so/)
- [ISO 27001 Standard](https://www.iso.org/standard/27001)

### 13.3 Related Documents

- [TPRM DATA_MODELS.md](../../DATA_MODELS.md)
- [TPRM README.md](../../README.md)
- [Implementation Plan: LLM Validation Feature](../../plans/2026-04-09-llm-validation-implementation.md) (To be created)

---

## 14. Approval Record

**Design Status**: ✅ Approved for Implementation

**Approved By**: [User Name]
**Approval Date**: 2026-04-09
**Comments**:

---

**End of Design Specification**
