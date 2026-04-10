# LLM-Based Questionnaire Validation — Implementation Plan v2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an in-backend LLM validation module that lets assessors upload a compliance document, sanitizes it, runs Gemini against each questionnaire response, and surfaces suggestions as inline chips in the existing assessor review UI. Accepted suggestions flow through the existing `findingPromotion.service.js` pipeline into the Risk Register.

**Spec:** `../specs/2026-04-10-llm-validation-design-v2.md` — read it in full before starting. Every decision in this plan traces back to a section of the spec.

**Architecture:** In-backend module at `backend/src/modules/llm_validation/`. Per-tenant Mongoose factory models. Multer for upload (mirrors `backend/src/modules/shared/routes/upload.routes.js`). Gemini 2.5 Flash via `@google/generative-ai`. BM25 retrieval via `natural`. Frontend touches existing `AssessmentDetail.tsx` + `AssessmentLifecycleStages.tsx` + `QuestionnaireForm.tsx` — no parallel findings UI.

**Tech Stack:** Node.js 18+, Express, Mongoose (multi-tenant factory pattern), React 18 + TypeScript, `@google/generative-ai`, `pdf-parse`, `mammoth`, `natural`, `node-cron`, Multer, Joi.

**Timeline:** ~4 weeks, 11 chunks. Do not merge Chunk N+1 until Chunk N verifies green.

---

## Golden Rules (re-read before every chunk)

1. **Never start on master.** Create a branch `feat/llm-validation` (or per-chunk sub-branch) before writing code.
2. **Verify-first before installing a dep.** Open `backend/package.json` and grep; only `npm install` if the package is actually missing.
3. **Restart backend** after env-var changes or new route registration and confirm the log line `Server listening on 5002`.
4. **Factory pattern only.** Every model file exports a function `(db) => db.model(name, schema)`. Never `mongoose.model()` directly. Reference: `backend/src/modules/risks/models/Risk.js` and `findingPromotion.service.js:25-29`.
5. **Tenant isolation is `req.db`.** Every service method accepts `db` in its constructor, never reaches for a global mongoose instance.
6. **No hallucination.** If a file path, function name, or field is referenced in this plan and the engineer cannot locate it, stop and ask — don't invent.
7. **TDD.** Failing test → minimal code → passing test → commit. Every step that adds behavior has a test step that precedes it.
8. **Small commits.** Commit after each completed step where a test passes. Commit messages follow the existing repo style (see `git log --oneline -20`).
9. **Do not touch `findingPromotion.service.js` or the Risk Register path.** The whole point of this design is that accepted suggestions flow through the existing pipeline untouched.
10. **Feature flag first.** `LLM_VALIDATION_ENABLED=false` must hide all UI and 503 all routes from day one.

---

## Chunk 0 — Prep & Environment

**Files:**
- Modify: `backend/.env` (local only — do not commit secrets)
- Modify: `backend/.env.example`
- Create: `docs/superpowers/progress/2026-04-10-llm-validation.md` (progress log)

- [ ] **Step 1: Branch from current master**

```bash
git checkout master
git pull
git checkout -b feat/llm-validation
```

- [ ] **Step 2: Verify backend runs clean**

Run: `cd backend && npm run dev`
Expected: `Server listening on 5002`, no unhandled errors. Kill process.

- [ ] **Step 3: Add env vars to `backend/.env`**

Paste the full block from spec §14 into `backend/.env`. Set `LLM_VALIDATION_ENABLED=false` for now. Leave `GEMINI_API_KEY=` blank until Chunk 4. Mirror the same keys into `backend/.env.example` with empty values.

- [ ] **Step 4: Restart backend and confirm env loads**

Run: `npm run dev`
Add a temporary `console.log('[llm-validation] flag:', process.env.LLM_VALIDATION_ENABLED);` at the top of `backend/src/app.js` (or wherever the entry file lives — verify by reading `backend/package.json` `scripts.dev`). Confirm it logs `false`, then remove the log and restart.

- [ ] **Step 5: Verify package.json for existing deps**

Open `backend/package.json`. For each of: `@google/generative-ai`, `pdf-parse`, `mammoth`, `natural`, `node-cron`, `multer`, `joi`, record which are already present. Write the list to `docs/superpowers/progress/2026-04-10-llm-validation.md` under "Existing deps". This avoids duplicate installs later.

- [ ] **Step 6: Commit env scaffolding**

```bash
git add backend/.env.example docs/superpowers/progress/2026-04-10-llm-validation.md
git commit -m "chore(llm-validation): scaffold env vars and progress log"
```

---

## Chunk 1 — Data Models

**Files:**
- Create: `backend/src/modules/llm_validation/models/ValidationJob.js`
- Create: `backend/src/modules/llm_validation/models/SanitizedDocument.js`
- Modify: `backend/src/modules/assessments/models/Assessment.js` (add `llmSuggestion` subfield to `ResponseSchema` around lines 15-27)
- Modify: `backend/src/modules/vendors/models/Vendor.js` (add optional `aliases: [String]` field)
- Create: `backend/src/modules/llm_validation/models/__tests__/ValidationJob.test.js`
- Create: `backend/src/modules/llm_validation/models/__tests__/SanitizedDocument.test.js`

### Task 1.1: ValidationJob model

- [ ] **Step 1: Write failing model shape test**

Create `backend/src/modules/llm_validation/models/__tests__/ValidationJob.test.js`:

```javascript
const mongoose = require('mongoose');
const ValidationJobFactory = require('../ValidationJob');

describe('ValidationJob model', () => {
    let db;
    beforeAll(async () => {
        db = await mongoose.createConnection('mongodb://127.0.0.1:27017/tprm_test_llm').asPromise();
    });
    afterAll(async () => { await db.dropDatabase(); await db.close(); });

    it('creates a valid pending job', async () => {
        const ValidationJob = ValidationJobFactory(db);
        const job = await ValidationJob.create({
            assessmentId: new mongoose.Types.ObjectId(),
            vendorId: new mongoose.Types.ObjectId(),
            status: 'pending',
            cost: { inputTokens: 0, outputTokens: 0, estimatedUsd: 0, budgetCapUsd: 1.0 },
            progress: { questionsTotal: 0, questionsDone: 0 },
            startedBy: new mongoose.Types.ObjectId()
        });
        expect(job.status).toBe('pending');
        expect(job.suggestionsCreated).toBe(0);
    });

    it('rejects an invalid status', async () => {
        const ValidationJob = ValidationJobFactory(db);
        await expect(ValidationJob.create({
            assessmentId: new mongoose.Types.ObjectId(),
            vendorId: new mongoose.Types.ObjectId(),
            status: 'nonsense',
            startedBy: new mongoose.Types.ObjectId()
        })).rejects.toThrow();
    });
});
```

- [ ] **Step 2: Run test, expect failure (file does not exist)**

Run: `cd backend && npx jest modules/llm_validation/models/__tests__/ValidationJob.test.js`
Expected: FAIL (`Cannot find module '../ValidationJob'`)

- [ ] **Step 3: Create `ValidationJob.js` factory**

```javascript
const mongoose = require('mongoose');

const ValidationJobSchema = new mongoose.Schema({
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    sanitizedDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'SanitizedDocument', default: null },
    status: {
        type: String,
        enum: ['pending', 'sanitizing', 'awaiting_approval', 'running',
               'completed', 'completed_partial', 'failed', 'aborted_budget'],
        default: 'pending',
        required: true,
        index: true
    },
    progress: {
        questionsTotal: { type: Number, default: 0 },
        questionsDone:  { type: Number, default: 0 }
    },
    cost: {
        inputTokens:    { type: Number, default: 0 },
        outputTokens:   { type: Number, default: 0 },
        estimatedUsd:   { type: Number, default: 0 },
        budgetCapUsd:   { type: Number, default: 1.0 }
    },
    suggestionsCreated: { type: Number, default: 0 },
    suggestionsDropped: { type: Number, default: 0 },
    error: { type: String, default: null },
    assessmentStatusAtStart: { type: String, default: null },
    startedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    completedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = (db) => db.models.ValidationJob || db.model('ValidationJob', ValidationJobSchema);
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx jest modules/llm_validation/models/__tests__/ValidationJob.test.js`
Expected: PASS (2/2).

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/llm_validation/models/ValidationJob.js \
        backend/src/modules/llm_validation/models/__tests__/ValidationJob.test.js
git commit -m "feat(llm-validation): add ValidationJob per-tenant model"
```

### Task 1.2: SanitizedDocument model

- [ ] **Step 1: Write failing model shape test**

Create `backend/src/modules/llm_validation/models/__tests__/SanitizedDocument.test.js` following the same pattern as ValidationJob. Test: create with statistics+maskingMetadata works; confidenceScore defaults to 1.0; expiresAt required.

- [ ] **Step 2: Run test, expect failure**

Run: `npx jest modules/llm_validation/models/__tests__/SanitizedDocument.test.js`
Expected: FAIL.

- [ ] **Step 3: Create `SanitizedDocument.js` factory**

Schema fields — match spec §3.1 exactly:
- `assessmentId` (indexed), `vendorId`, `originalFileName`, `originalMimeType`, `originalSizeBytes`
- `sanitizedTextPath: String, required`
- `maskingMetadata: [{ type, placeholder, source: {enum}, positions: [Number] }]`
- `statistics: { totalEntities, byType: Mixed, confidenceScore: {min:0,max:1,default:1}, warnings: [String] }`
- `approved: Boolean default false`, `approvedBy`, `approvedAt`
- `expiresAt: { type: Date, required: true, index: true }`
- `timestamps: true`

Export factory `module.exports = (db) => db.models.SanitizedDocument || db.model('SanitizedDocument', schema)`.

- [ ] **Step 4: Run test, confirm pass**

Run: `npx jest modules/llm_validation/models/__tests__/SanitizedDocument.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/llm_validation/models/SanitizedDocument.js \
        backend/src/modules/llm_validation/models/__tests__/SanitizedDocument.test.js
git commit -m "feat(llm-validation): add SanitizedDocument per-tenant model"
```

### Task 1.3: Extend Assessment `ResponseSchema` with `llmSuggestion`

- [ ] **Step 1: Read existing ResponseSchema**

Open `backend/src/modules/assessments/models/Assessment.js`. Locate the `ResponseSchema` definition (approx lines 15-27 per prior reading). Verify the surrounding field list (questionId, answer, comment, attachments, internalComments, status, severity, score). Record exact current line numbers in the progress log.

- [ ] **Step 2: Write a failing test for the new subfield**

Create `backend/src/modules/assessments/models/__tests__/Assessment.llmSuggestion.test.js` that loads the Assessment factory against a test DB, creates a minimal assessment with `responses: [{ questionId: 'Q1', llmSuggestion: { findingType: 'contradiction', severity: 'High', description: 'x', status: 'pending' } }]`, and asserts readback of `responses[0].llmSuggestion.findingType === 'contradiction'`.

- [ ] **Step 3: Run, expect failure**

Expected: FAIL because `llmSuggestion` is not in schema so it drops on save.

- [ ] **Step 4: Add `llmSuggestion` subfield**

Inside `ResponseSchema`, add the block from spec §3.2 verbatim (the `llmSuggestion` subdocument with jobId, findingType, severity, description, evidenceQuote, controlsMapped, status, dismissedBy, dismissedReason, acceptedBy, createdAt). Do not modify any other field of ResponseSchema.

- [ ] **Step 5: Run, confirm pass**

Expected: PASS. Also rerun the full assessment test file (`npx jest modules/assessments/models`) to ensure no regression.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/assessments/models/Assessment.js \
        backend/src/modules/assessments/models/__tests__/Assessment.llmSuggestion.test.js
git commit -m "feat(llm-validation): add llmSuggestion subfield to Assessment.ResponseSchema"
```

### Task 1.4: Add `aliases` to Vendor model

- [ ] **Step 1: Open `backend/src/modules/vendors/models/Vendor.js`**

Read the full schema. Confirm existing fields: name, contactName, contactEmail, website, industry, etc.

- [ ] **Step 2: Add `aliases: [{ type: String, trim: true }]` default `[]`**

Place it near the other vendor-identity fields (around `name`, `website`). Minimal, optional, no validation.

- [ ] **Step 3: Restart backend and smoke test**

Run: `npm run dev`. Confirm server starts. Hit `GET /api/vendors` with a valid cookie — confirm no schema errors. Stop server.

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/vendors/models/Vendor.js
git commit -m "feat(llm-validation): add optional vendor.aliases for deny-list seeding"
```

---

## Chunk 2 — Document Parsing

**Files:**
- Create: `backend/src/modules/llm_validation/services/documentParser.service.js`
- Create: `backend/src/modules/llm_validation/services/__tests__/documentParser.service.test.js`
- Create: `backend/src/modules/llm_validation/__fixtures__/sample.pdf` (small 1-page test PDF; generate via `pdfkit` script or keep a check-in fixture)
- Create: `backend/src/modules/llm_validation/__fixtures__/sample.docx`

### Task 2.1: Install parser deps (verify-first)

- [ ] **Step 1: Grep package.json**

Open `backend/package.json`. Search for `pdf-parse` and `mammoth`. If present, skip install. If missing, install only the missing ones:

```bash
cd backend && npm install pdf-parse mammoth
```

- [ ] **Step 2: Commit lockfile changes**

```bash
git add backend/package.json backend/package-lock.json
git commit -m "chore(llm-validation): add pdf-parse and mammoth for document parsing"
```

### Task 2.2: Parser service

- [ ] **Step 1: Write failing tests**

Create test file that imports `DocumentParserService`, calls `parse(buffer, 'application/pdf')` and `parse(buffer, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')` against the fixtures, and asserts `result.text.length > 100` plus `result.pageCount >= 1`. Also assert:
- Corrupted file throws `DocumentParseError` with `code: 'PARSE_FAILED'`
- Empty text (< 500 chars) returns with `warnings: ['Document appears to be scanned...']`
- Unsupported mime → throws `code: 'UNSUPPORTED_TYPE'`

- [ ] **Step 2: Run, expect failure**

Expected: module not found.

- [ ] **Step 3: Implement minimum service**

```javascript
// backend/src/modules/llm_validation/services/documentParser.service.js
const pdfParse = require('pdf-parse');
const mammoth  = require('mammoth');

class DocumentParseError extends Error {
    constructor(message, code) { super(message); this.code = code; }
}

class DocumentParserService {
    async parse(buffer, mimeType) {
        try {
            if (mimeType === 'application/pdf') return this._parsePdf(buffer);
            if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return this._parseDocx(buffer);
            throw new DocumentParseError(`Unsupported mime type: ${mimeType}`, 'UNSUPPORTED_TYPE');
        } catch (err) {
            if (err instanceof DocumentParseError) throw err;
            throw new DocumentParseError(`Parse failed: ${err.message}`, 'PARSE_FAILED');
        }
    }
    async _parsePdf(buffer) {
        const res = await pdfParse(buffer);
        return this._wrap(res.text, res.numpages);
    }
    async _parseDocx(buffer) {
        const res = await mammoth.extractRawText({ buffer });
        return this._wrap(res.value, 1);
    }
    _wrap(text, pageCount) {
        const warnings = [];
        const clean = (text || '').replace(/\r\n/g, '\n').trim();
        if (clean.length < 500) {
            warnings.push('Document appears to be scanned. Text extraction yielded < 500 characters. Consider re-uploading a text-based PDF.');
        }
        return { text: clean, pageCount: pageCount || 1, warnings };
    }
}

module.exports = { DocumentParserService, DocumentParseError };
```

- [ ] **Step 4: Generate test fixtures**

Write a throwaway script (do not commit) to create `sample.pdf` (use `pdfkit` or an existing library) and `sample.docx` (mammoth round-trip). Commit only the resulting binary fixtures. Each should contain ≥ 600 chars of lorem ipsum + an obvious identifier like "SOC 2 Control CC6.1".

- [ ] **Step 5: Run tests, confirm pass**

Run: `npx jest modules/llm_validation/services/__tests__/documentParser.service.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/llm_validation/services/documentParser.service.js \
        backend/src/modules/llm_validation/services/__tests__/documentParser.service.test.js \
        backend/src/modules/llm_validation/__fixtures__/
git commit -m "feat(llm-validation): implement PDF/DOCX document parser"
```

---

## Chunk 3 — Sanitization Pipeline (5 Passes)

**Files:**
- Create: `backend/src/modules/llm_validation/services/sanitization.service.js`
- Create: `backend/src/modules/llm_validation/services/__tests__/sanitization.service.test.js`
- Create: `backend/src/modules/llm_validation/utils/regexPatterns.js`

Each pass from spec §4 is a separate task so corner cases stay surfaced.

### Task 3.1: Regex pattern library

- [ ] **Step 1: Write failing tests for each pattern**

Create `backend/src/modules/llm_validation/utils/__tests__/regexPatterns.test.js`. For each pattern (email, phone, SSN, Luhn-valid credit card, IPv4, IPv6, URL, bare domain, street address), write two assertions: one positive example matches, one negative example does not.

- [ ] **Step 2: Run, expect failure**

Expected: FAIL (module missing).

- [ ] **Step 3: Implement patterns**

```javascript
// backend/src/modules/llm_validation/utils/regexPatterns.js
module.exports = {
    EMAIL:  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    PHONE:  /\+?\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g,
    SSN:    /\b\d{3}-\d{2}-\d{4}\b/g,
    IPV4:   /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    IPV6:   /\b(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}\b/gi,
    URL:    /\bhttps?:\/\/[^\s<>"']+/gi,
    DOMAIN: /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}\b/gi,
    STREET: /\b\d{1,5}\s+[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)?\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct)\b/g,
    CC_CANDIDATE: /\b(?:\d[ -]*?){13,19}\b/g
};
// Note: credit cards require Luhn validation at apply-time to avoid false positives.
```

- [ ] **Step 4: Run, confirm pass**

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/llm_validation/utils/regexPatterns.js \
        backend/src/modules/llm_validation/utils/__tests__/regexPatterns.test.js
git commit -m "feat(llm-validation): add PII regex pattern library"
```

### Task 3.2: Pass A — deny-list masking

- [ ] **Step 1: Write failing test**

Test: given vendor `{ name: 'Acme Corp', contactName: 'Jane Doe', contactEmail: 'jd@acme.com', website: 'https://acme.com', aliases: ['Acme Inc'] }` and text `"Acme Corp (formerly Acme Inc) was audited. Contact: Jane Doe at jd@acme.com. Visit acme.com."`, assert the returned text contains `[VENDOR_NAME]`, `[CONTACT]`, `[CONTACT_EMAIL]`, `[VENDOR_DOMAIN]`, zero occurrences of `Acme`, `Jane Doe`, `acme.com`.

- [ ] **Step 2: Run, expect failure (service missing)**

- [ ] **Step 3: Implement `SanitizationService.passA_denyList(text, vendor)`**

Create the service skeleton:

```javascript
// backend/src/modules/llm_validation/services/sanitization.service.js
const patterns = require('../utils/regexPatterns');

class SanitizationService {
    constructor(llmProvider = null, config = {}) {
        this.llmProvider = llmProvider; // optional until Chunk 4; Pass C only uses it if provided
        this.config = {
            minConfidenceAutoApprove: Number(process.env.LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE) || 0.9,
            ...config
        };
    }

    passA_denyList(text, vendor) {
        const terms = this._buildDenyList(vendor);
        let out = text;
        const metadata = [];
        for (const { value, placeholder, type } of terms) {
            if (!value) continue;
            const esc = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${esc}\\b`, 'gi');
            let match;
            const positions = [];
            while ((match = re.exec(out)) !== null) positions.push(match.index);
            if (positions.length) {
                out = out.replace(re, placeholder);
                metadata.push({ type, placeholder, source: 'deny_list', positions });
            }
        }
        return { text: out, metadata };
    }

    _buildDenyList(vendor) {
        const terms = [];
        if (vendor.name) terms.push({ value: vendor.name, placeholder: '[VENDOR_NAME]', type: 'VENDOR_NAME' });
        (vendor.aliases || []).forEach(a => terms.push({ value: a, placeholder: '[VENDOR_NAME]', type: 'VENDOR_NAME' }));
        if (vendor.contactName) terms.push({ value: vendor.contactName, placeholder: '[CONTACT]', type: 'PERSON' });
        if (vendor.contactEmail) {
            terms.push({ value: vendor.contactEmail, placeholder: '[CONTACT_EMAIL]', type: 'EMAIL' });
            const domain = vendor.contactEmail.split('@')[1];
            if (domain) terms.push({ value: domain, placeholder: '[VENDOR_DOMAIN]', type: 'DOMAIN' });
        }
        if (vendor.website) {
            try {
                const host = new URL(vendor.website).hostname.replace(/^www\./, '');
                terms.push({ value: host, placeholder: '[VENDOR_DOMAIN]', type: 'DOMAIN' });
            } catch { /* ignore bad URL */ }
        }
        // Sort longest-first to prevent sub-string collisions (e.g. "Acme" before "Acme Corp")
        return terms.sort((a, b) => (b.value || '').length - (a.value || '').length);
    }
}

module.exports = SanitizationService;
```

- [ ] **Step 4: Run, confirm pass**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(llm-validation): sanitization Pass A deny-list masking"
```

### Task 3.3: Pass B — regex PII masking

- [ ] **Step 1: Write failing tests**

For each pattern type (email, phone, SSN, credit card Luhn, IPv4, URL, domain, street), assert the masked text contains the right placeholder with an incrementing index (`[EMAIL_1]`, `[EMAIL_2]`, ...).

- [ ] **Step 2: Implement `passB_regex(text, metadata)`**

Iterate each pattern, replace matches with typed placeholder, maintain per-type counter, push metadata. For `CC_CANDIDATE`, only mask if Luhn-valid (write a small `luhn()` helper inline).

- [ ] **Step 3: Run, confirm pass**

- [ ] **Step 4: Commit**

```bash
git commit -am "feat(llm-validation): sanitization Pass B regex PII masking"
```

### Task 3.4: Pass C — Gemini NER discovery (MOCKED provider for now)

- [ ] **Step 1: Write failing test using a mock LLM provider**

```javascript
const mockProvider = {
    async extractEntities(text) {
        return { organizations: ['Globex Subsidiary'], persons: ['John Smith'] };
    }
};
const svc = new SanitizationService(mockProvider);
const out = await svc.passC_gemini(inputText);
// Assert 'Globex Subsidiary' is now masked as [ORG_1] and 'John Smith' as [PERSON_1]
```

- [ ] **Step 2: Implement `passC_gemini(text, metadata)`**

If `this.llmProvider` is null, return `{ text, metadata, skipped: true, reason: 'no_provider' }`. Otherwise:

1. Call `this.llmProvider.extractEntities(text)` (timeout via `Promise.race`, default 30s from config).
2. Filter out any entity that is a placeholder (`^\[[A-Z_]+(_\d+)?\]$`) or is all-whitespace.
3. For each entity, add to metadata (`source: 'gemini_ner'`, `type: 'ORG' | 'PERSON'`) and perform case-insensitive whole-word replacement with a fresh placeholder (`[ORG_1]`, `[PERSON_1]`, ...).

- [ ] **Step 3: Run, confirm pass**

- [ ] **Step 4: Commit**

```bash
git commit -am "feat(llm-validation): sanitization Pass C Gemini NER (provider-injected)"
```

### Task 3.5: Pass D — dynamic re-masking

Pass D is folded into Pass C's replacement step above. Add a unit test that confirms a discovered entity mentioned multiple times is masked at every occurrence. Commit if any code adjustment was needed, otherwise move on.

### Task 3.6: Pass E — verification sweep + confidence scoring

- [ ] **Step 1: Write failing tests**

Case A: input already fully masked — returns `{ leaks: [], confidence: 1.0 }`.
Case B: input leaks one email + vendor name substring — returns `confidence <= 0.85` and `warnings` array populated.

- [ ] **Step 2: Implement `passE_verify(text, vendor, metadata)`**

Rules (spec §4 Pass E + confidence math):

```javascript
let confidence = 1.0;
const warnings = [];
const leaks = { email: 0, phone: 0, vendorName: 0, contactName: 0, vendorDomain: 0, pii: 0 };

// Re-run regex
if (patterns.EMAIL.test(text)) { /* count, mask again, push warning */ }
// etc for phone/ssn/ipv4

// Substring checks (case-insensitive)
if (vendor.name && new RegExp(`\\b${escape(vendor.name)}\\b`, 'i').test(text)) { leaks.vendorName++; }
// etc

// Apply confidence math from spec §4
confidence -= leaks.pii * 0.10;
confidence -= leaks.vendorName * 0.15;
confidence -= leaks.contactName * 0.05;
confidence -= (leaks.email + leaks.phone) * 0.10;
if (leaks.vendorName > 0) confidence = Math.min(confidence, 0.85);
confidence = Math.max(0, Math.min(1, confidence));
return { text, confidence, warnings, leaks };
```

- [ ] **Step 3: Run tests, confirm pass**

- [ ] **Step 4: Commit**

```bash
git commit -am "feat(llm-validation): sanitization Pass E verification sweep + confidence scoring"
```

### Task 3.7: Orchestrator `sanitize(text, vendor)`

- [ ] **Step 1: Write end-to-end test**

Input: realistic 3-paragraph text containing vendor name, contact email, phone, SSN, unknown subsidiary name. Mock LLM provider returns the subsidiary. Expect final confidence ≥ 0.95, all sensitive tokens absent, metadata lists every masked entity.

- [ ] **Step 2: Implement orchestrator**

```javascript
async sanitize(text, vendor) {
    const metadata = [];
    const a = this.passA_denyList(text, vendor);     metadata.push(...a.metadata);
    const b = this.passB_regex(a.text, metadata);    metadata.push(...b.metadata);
    const c = await this.passC_gemini(b.text, metadata);
    metadata.push(...(c.metadata || []));
    const e = this.passE_verify(c.text, vendor, metadata);
    return {
        text: e.text,
        metadata,
        statistics: {
            totalEntities: metadata.length,
            byType: this._countByType(metadata),
            confidenceScore: e.confidence,
            warnings: e.warnings
        }
    };
}
```

- [ ] **Step 3: Run tests, confirm pass**

- [ ] **Step 4: Commit**

```bash
git commit -am "feat(llm-validation): sanitization orchestrator with 5 passes"
```

---

## Chunk 4 — LLM Provider Abstraction + Gemini Implementation

**Files:**
- Create: `backend/src/modules/llm_validation/services/llmProvider.service.js`
- Create: `backend/src/modules/llm_validation/services/providers/gemini.provider.js`
- Create: `backend/src/modules/llm_validation/utils/promptBuilder.js`
- Create: `backend/src/modules/llm_validation/utils/tokenCounter.js`
- Create: `backend/src/modules/llm_validation/utils/costCalculator.js`
- Tests: one file per unit.

### Task 4.1: Install Gemini SDK (verify-first)

- [ ] **Step 1: Grep `package.json` for `@google/generative-ai`**
- [ ] **Step 2: If missing, install**

```bash
cd backend && npm install @google/generative-ai
```

- [ ] **Step 3: Commit lockfile changes**

### Task 4.2: `promptBuilder.js`

- [ ] **Step 1: Write test**

Given `{ question, vendorAnswer, chunks: [{text,sectionLabel}], vendor }`, the builder returns `{ systemPrompt, userPrompt, responseSchema }` where `systemPrompt` contains all 4 CRITICAL RULES from spec §6.2, `userPrompt` wraps vendor response in `<<<VENDOR_RESPONSE>>>...<<<END>>>` (spec corner case #14), and `responseSchema` matches spec §6.2 exactly.

- [ ] **Step 2: Implement, run test, commit**

### Task 4.3: `tokenCounter.js`

- [ ] **Step 1: Write test**

Approximate counter: `countTokens(text)` returns `Math.ceil(text.length / 4)`. Test with known strings. Good enough for pre-call budget checks; actual usage comes from the Gemini response metadata.

- [ ] **Step 2: Implement, commit**

### Task 4.4: `costCalculator.js`

- [ ] **Step 1: Write test**

`estimateCost({ inputTokens, outputTokens, pricing: { inputPerM: 0.075, outputPerM: 0.30 } })` → returns dollars. Assert `(5000*0.075 + 500*0.30) / 1_000_000 === 0.000525`.

- [ ] **Step 2: Implement, commit**

### Task 4.5: `LLMProvider` base + `GeminiProvider`

- [ ] **Step 1: Write tests — use `nock` or a dependency-injected client**

Do **not** hit real Gemini API in unit tests. Pass an injectable `client` in the constructor. Assertions:
- `analyze()` calls `client.generateContent()` with the built prompt and `responseSchema`
- If response JSON is valid per schema, returns parsed `Finding`
- If response's `evidence_quote` is not found verbatim in provided chunks, `analyze()` returns `null` (hallucination guard)
- Retries 3 times on 429/503; final failure returns `{ error: 'unavailable' }`
- Respects 30s timeout

- [ ] **Step 2: Implement `providers/gemini.provider.js`**

Skeleton:

```javascript
const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiProvider {
    constructor({ apiKey, model, nerModel, temperature, maxOutputTokens, timeoutMs, client } = {}) {
        this.apiKey = apiKey || process.env.GEMINI_API_KEY;
        this.model = model || process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        this.nerModel = nerModel || process.env.GEMINI_NER_MODEL || this.model;
        this.temperature = temperature ?? Number(process.env.GEMINI_TEMPERATURE ?? 0.2);
        this.maxOutputTokens = maxOutputTokens || Number(process.env.GEMINI_MAX_OUTPUT_TOKENS || 2048);
        this.timeoutMs = timeoutMs || Number(process.env.LLM_VALIDATION_LLM_CALL_TIMEOUT_MS || 30000);
        this.client = client || (this.apiKey ? new GoogleGenerativeAI(this.apiKey) : null);
    }

    getName() { return this.model; }
    getPricing() { return { inputPerM: 0.075, outputPerM: 0.30 }; }

    async analyze({ question, vendorAnswer, chunks, vendor }) { /* ... */ }
    async extractEntities(text) { /* ... */ }

    async _callWithRetry(fn, attempts = 3) { /* 1s, 3s, 9s backoff on 429/503 */ }
    _verifyQuote(quote, sourceText) { /* normalized whitespace includes check */ }
}

module.exports = GeminiProvider;
```

- [ ] **Step 3: Run tests, confirm pass**

- [ ] **Step 4: Write `llmProvider.service.js` factory**

A simple selector:

```javascript
const GeminiProvider = require('./providers/gemini.provider');
module.exports = function getLLMProvider() {
    const name = process.env.LLM_VALIDATION_PROVIDER || 'gemini';
    if (name === 'gemini') return new GeminiProvider();
    throw new Error(`Unsupported LLM provider: ${name}`);
};
```

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(llm-validation): Gemini provider with hallucination guard and retry"
```

### Task 4.6: Real-API smoke test (manual, gated)

- [ ] **Step 1: Add `GEMINI_API_KEY` to local `.env` only**
- [ ] **Step 2: Create `backend/scripts/llm-validation-smoke.js`** that instantiates `GeminiProvider` with no injected client and calls `analyze()` with a hardcoded tiny input
- [ ] **Step 3: Run `node backend/scripts/llm-validation-smoke.js`**, confirm it returns a Finding-shaped object
- [ ] **Step 4: Delete the script (do not commit)**
- [ ] **Step 5: Log success in progress file**

---

## Chunk 5 — BM25 Retrieval

**Files:**
- Create: `backend/src/modules/llm_validation/services/retrieval.service.js`
- Create: `backend/src/modules/llm_validation/services/__tests__/retrieval.service.test.js`

### Task 5.1: Install `natural`

- [ ] **Step 1: Grep `package.json`** — if missing, `npm install natural`. Commit lockfile.

### Task 5.2: Chunking algorithm

- [ ] **Step 1: Write failing test**

Input: a 3000-char document with two SOC 2 section headers (`CC6.1`, `CC6.2`) and body text. Assert:
- `chunks.length >= 2`
- Each chunk has `{ text, sectionLabel, tokens }`
- No chunk exceeds 800 tokens
- Consecutive chunks share ≥ 100 overlap tokens
- Empty input returns `[]`

- [ ] **Step 2: Implement `RetrievalService.chunk(text)`**

Use spec §5 algorithm: header regex split → merge tinies → pad with overlap. Token estimate via `tokenCounter`.

- [ ] **Step 3: Run, confirm pass**

- [ ] **Step 4: Commit**

### Task 5.3: BM25 retrieval

- [ ] **Step 1: Write failing test**

Given chunks containing "access control CC6.1 encryption at rest" and "backup recovery CC7.2 availability", query `"What encryption do you use at rest?"` must return the first chunk as top-1 with score > 2.0. Query `"What color is the sky?"` must return empty result because best score < threshold.

- [ ] **Step 2: Implement `retrieveTopK(query, chunks, k=5, minScore=2.0)`**

Use `natural.BM25` or implement TF-IDF + BM25 formula directly if the library's BM25 class behaves oddly (the `natural` API has changed between versions — verify what's in the installed version). Return top-K deduped, always include `chunks[0]` as intro anchor per spec §5.

- [ ] **Step 3: Run tests, confirm pass**

- [ ] **Step 4: Commit**

```bash
git commit -am "feat(llm-validation): BM25 retrieval with no-match fallback"
```

---

## Chunk 6 — Validation Engine Orchestration

**Files:**
- Create: `backend/src/modules/llm_validation/services/validationEngine.service.js`
- Create: `backend/src/modules/llm_validation/services/__tests__/validationEngine.service.test.js`

### Task 6.1: Engine skeleton

- [ ] **Step 1: Write test — happy path**

Mock all collaborators (parser, sanitizer, retrieval, provider). Feed a 2-question assessment. Assert:
- `ValidationJob` moves `pending → sanitizing → awaiting_approval` (if `autoApproveSanitization: false`)
- Once sanitization approved + run invoked, `→ running → completed`
- Two responses have `llmSuggestion` populated
- `job.cost.estimatedUsd > 0` and `< budgetCap`
- `job.progress.questionsDone === 2`

- [ ] **Step 2: Write failing budget-cap test**

Mock provider to always return a cost that blows the cap after question 1. Assert job ends as `aborted_budget` with `progress.questionsDone === 1`.

- [ ] **Step 3: Write failing status-change mid-run test**

Mock Assessment so that after question 1 its status flips to `Approved`. Assert job ends as `completed_partial`.

- [ ] **Step 4: Write failing reassessment-lock test**

Mock `findingPromotion.service.getOpenRisksByQuestion()` to return an open risk for Q1. Assert Q1's `llmSuggestion` is NOT populated, Q2's is.

- [ ] **Step 5: Write failing "preserve accepted" test**

Pre-populate Q1's `llmSuggestion.status = 'accepted'`. Run engine again. Assert Q1's suggestion is UNCHANGED (spec corner case #25).

- [ ] **Step 6: Run all tests — expect failures**

- [ ] **Step 7: Implement `ValidationEngineService`**

Key methods: `startSanitizationJob(assessment, fileBuffer, fileMeta, user)`, `approveSanitization(jobId, user)`, `runValidation(jobId, user)`. Each loop iteration must:

1. Refetch `assessment.status` from DB (not the in-memory snapshot) — abort if drifted
2. Check budget cap
3. Check if the question already has an open risk via `FindingPromotionService.getOpenRisksByQuestion(vendorId, [questionId])`
4. Skip if response has `llmSuggestion.status === 'accepted'`
5. Retrieve chunks, call provider, verify quote, write suggestion
6. Update `job.progress` + `job.cost` and save

- [ ] **Step 8: Run tests, confirm pass** (green all 5 scenarios)

- [ ] **Step 9: Commit**

```bash
git commit -am "feat(llm-validation): validation engine orchestration with budget + status guards"
```

### Task 6.2: Reap stale `running` jobs on startup

- [ ] **Step 1: Write failing test**

Create a ValidationJob with `status: 'running'` and `updatedAt` 45 minutes ago. Call `reapStaleJobs(db)`. Assert it's now `failed` with `error: 'reaped-stale'`.

- [ ] **Step 2: Implement `reapStaleJobs(db)` in engine service**

- [ ] **Step 3: Wire into backend startup** — add to `backend/src/app.js` (or whatever bootstraps tenant DBs) behind `if (process.env.LLM_VALIDATION_ENABLED === 'true')`. Iterate tenant DBs — follow the existing pattern in the backend for per-tenant startup hooks (search codebase for `tenants.forEach` or similar).

- [ ] **Step 4: Restart backend, confirm no errors, commit**

---

## Chunk 7 — Backend Routes & Middleware

**Files:**
- Create: `backend/src/modules/llm_validation/routes/validation.routes.js`
- Create: `backend/src/modules/llm_validation/middleware/uploadMiddleware.js`
- Create: `backend/src/modules/llm_validation/routes/__tests__/validation.routes.test.js` (supertest)
- Modify: `backend/src/app.js` (register routes)
- Modify: `backend/src/security/middleware/AuthGuard.js` (add `llm_validation_run` permission)

### Task 7.1: Add permission key

- [ ] **Step 1: Open `backend/src/security/middleware/AuthGuard.js`** — confirm lines 119-159 contain the `ROLE_PERMISSIONS` map (verify first; adjust line numbers in the progress log if different).

- [ ] **Step 2: Write failing permission test**

In `AuthGuard.test.js` (create if absent), assert: Risk Manager and Assessor have `llm_validation_run`, Vendor and Business Owner do not, Admin does (via override logic).

- [ ] **Step 3: Add `llm_validation_run: ['Risk Manager', 'Assessor']` to the map**

- [ ] **Step 4: Add the same key to the frontend permission mirror**

Open `frontend/src/contexts/AuthContext.tsx`. Per the `permissions_augment_model` memory, `AuthGuard.RequirePermission` and `AuthContext.hasPermission` must mirror each other or BOs get silently locked out. Add the new permission symmetrically.

- [ ] **Step 5: Run tests, commit**

```bash
git commit -am "feat(llm-validation): add llm_validation_run permission"
```

### Task 7.2: Upload middleware

- [ ] **Step 1: Read `backend/src/modules/shared/routes/upload.routes.js`** to match the Multer pattern in use.

- [ ] **Step 2: Write failing test**

Assert: rejects > 25 MB, rejects non-pdf/docx/xlsx, creates per-tenant dir `uploads/llm-validation/{tenantId}/{assessmentId}/`, allows valid pdf.

- [ ] **Step 3: Implement middleware**

Use disk storage with dynamic destination from `req.tenantId + req.params.id`. Single file field name `complianceDocument`. Mirror the existing `shared/routes/upload.routes.js` conventions for size, filter, and error surfacing.

- [ ] **Step 4: Run tests, commit**

### Task 7.3: Routes

Build each of the 8 routes from spec §9. For each route:

- [ ] **Write supertest test first** (mocks the engine service)
- [ ] **Implement the route**
- [ ] **Add feature-flag guard** at the top of each handler: `if (process.env.LLM_VALIDATION_ENABLED !== 'true') return res.status(503).json({ success: false, message: 'LLM validation disabled' });`
- [ ] **Run tests, commit after each route**

Route checklist:
- [ ] `POST /api/assessments/:id/llm-validation/upload`
- [ ] `GET  /api/assessments/:id/llm-validation/sanitized/:docId`
- [ ] `POST /api/assessments/:id/llm-validation/approve-sanitization/:docId`
- [ ] `POST /api/assessments/:id/llm-validation/run`
- [ ] `GET  /api/assessments/:id/llm-validation/status`
- [ ] `POST /api/assessments/:id/llm-validation/suggestions/:questionId/accept`
- [ ] `POST /api/assessments/:id/llm-validation/suggestions/:questionId/dismiss`
- [ ] `DELETE /api/assessments/:id/llm-validation/document/:docId`

All routes run through `TenantResolver → AuthGuard → RequirePermission('llm_validation_run')`.

Additionally: the `run` route must check `MAX_CONCURRENT_JOBS_PER_TENANT` (spec §13) via `ValidationJob.countDocuments({ status: 'running' })`.

### Task 7.4: Register router

- [ ] **Step 1: Find route registration spot in `backend/src/app.js`** (look for existing `app.use('/api/...')` lines)
- [ ] **Step 2: Register `/api/assessments/:id/llm-validation` router** only if `process.env.LLM_VALIDATION_ENABLED === 'true'`
- [ ] **Step 3: Restart backend, confirm startup logs clean**
- [ ] **Step 4: Manual smoke test with curl**: upload a tiny PDF, approve sanitization, run, poll status. Log outcome in progress file.
- [ ] **Step 5: Commit**

```bash
git commit -am "feat(llm-validation): register validation routes with feature flag guard"
```

---

## Chunk 8 — Frontend Integration

**Files:**
- Create: `frontend/src/components/llm-validation/UploadComplianceDocument.tsx`
- Create: `frontend/src/components/llm-validation/SanitizationReviewModal.tsx`
- Create: `frontend/src/components/llm-validation/ValidationRunButton.tsx`
- Create: `frontend/src/components/llm-validation/SuggestionChip.tsx`
- Create: `frontend/src/components/llm-validation/DismissSuggestionDialog.tsx`
- Create: `frontend/src/services/llmValidation.api.ts`
- Modify: `frontend/src/pages/AssessmentDetail.tsx` (add sidebar panel + polling)
- Modify: `frontend/src/components/AssessmentLifecycleStages.tsx` (thread prop through)
- Modify: `frontend/src/components/QuestionnaireForm.tsx` (render chip in assessor review mode)
- Modify: `frontend/src/contexts/AuthContext.tsx` (add `llm_validation_run`)

### Task 8.1: API client module

- [ ] **Step 1: Create `llmValidation.api.ts`** with typed wrappers for each of the 8 routes. Use the same `api` axios instance as `services/api.ts`.

- [ ] **Step 2: Add types**: `LlmSuggestion`, `ValidationJob`, `SanitizedDocumentPreview`.

- [ ] **Step 3: Commit**

### Task 8.2: Components (top-down)

Implement in this order — each step compiles before moving on:

- [ ] **`UploadComplianceDocument.tsx`** — drag-drop + file picker + POST upload + shows sanitizing spinner. On success, returns `{ docId, statistics }` via callback.

- [ ] **`SanitizationReviewModal.tsx`** — modal with: sanitized text in monospace scrollable box, entity-type breakdown table, confidence ring (SVG circle showing % scaled), warnings list in red, `[Approve Sanitization]` disabled when `confidence < 0.90` AND warnings unacked checkbox unchecked.

- [ ] **`ValidationRunButton.tsx`** — button enabled only when sanitizedDoc is approved; triggers `run` route + starts polling every 3s; shows progress bar (questionsDone/questionsTotal); handles terminal states with distinct banners (completed, completed_partial, aborted_budget, failed).

- [ ] **`SuggestionChip.tsx`** — renders the chip exactly like spec §10.3 ASCII mockup. Accept handler must: (a) call onAccept parent callback with suggestion, which sets severity dropdown and appends to internalComments draft, (b) POST accept route to mark status. Dismiss handler opens `DismissSuggestionDialog`.

- [ ] **`DismissSuggestionDialog.tsx`** — modal with required reason textarea, POST dismiss route on submit.

### Task 8.3: Thread props through existing components

- [ ] **Step 1: Modify `AssessmentDetail.tsx`**

Add state: `llmJob`, `llmSuggestionsByQuestion`. Load existing job on mount via `GET status`. Render `<UploadComplianceDocument />` + `<SanitizationReviewModal />` + `<ValidationRunButton />` in a new sidebar panel guarded by:

```tsx
{featureFlags.llmValidationEnabled && hasPermission('llm_validation_run') && ['Submitted','Under Review'].includes(assessment.status) && (
    <LlmValidationPanel ... />
)}
```

Thread `llmSuggestionsByQuestion` down via props.

- [ ] **Step 2: Modify `AssessmentLifecycleStages.tsx`**

Accept `llmSuggestions` prop, pass through to `QuestionnaireForm`. Follow the exact same wiring pattern as `existingFindingRisks` (search that file for how the prop flows today).

- [ ] **Step 3: Modify `QuestionnaireForm.tsx`**

In assessor review mode only, render `<SuggestionChip />` above each question's severity buttons where a non-null, pending suggestion exists.

- [ ] **Step 4: Run `npm run dev` in frontend**, confirm no TS errors, open an assessment in Under Review, verify panel is visible only for Risk Manager/Assessor, not Vendor.

- [ ] **Step 5: Commit frontend**

```bash
git add frontend/src
git commit -m "feat(llm-validation): frontend UI with inline suggestion chips"
```

### Task 8.4: Feature flag exposure to frontend

The frontend needs to know whether to show the panel. Two options — pick one and be consistent:

- [ ] **Option A (preferred):** Add `llmValidationEnabled` to the `/api/auth/me` response (check where the backend assembles user/feature payload — likely `access_control/services/auth.service.js`, currently modified on this branch per git status). Expose via `AuthContext`.

- [ ] **Option B (fallback):** Add `REACT_APP_LLM_VALIDATION_ENABLED` to frontend `.env`. Simpler, but keeps frontend and backend flags in sync by convention only.

Pick Option A. Write a tiny test for the auth endpoint shape. Commit.

---

## Chunk 9 — Retention Cleanup Cron

**Files:**
- Create: `backend/src/modules/llm_validation/services/cleanup.service.js`
- Create: `backend/src/modules/llm_validation/services/__tests__/cleanup.service.test.js`
- Modify: `backend/src/app.js` (schedule cron at startup)

### Task 9.1: Cleanup service

- [ ] **Step 1: Write failing tests**

- Seed expired `SanitizedDocument` + stub `fs.unlink`. Assert file deleted + record removed.
- Seed `ValidationJob` with `completedAt > 30d ago` + `status !== 'running'`. Assert deleted.
- Seed `running` job from 35d ago — assert NOT deleted (still alive).

- [ ] **Step 2: Implement `CleanupService` iterating all tenant DBs**

Look at how existing code iterates tenants at startup (grep `tenants.forEach`, `for each tenant`, `getAllTenantDbs`, etc.). Use the same pattern.

- [ ] **Step 3: Run tests, confirm pass**

- [ ] **Step 4: Install `node-cron` (verify-first)** — likely already present. Grep `package.json`.

- [ ] **Step 5: Schedule in `backend/src/app.js`**

```javascript
if (process.env.LLM_VALIDATION_ENABLED === 'true') {
    const cron = require('node-cron');
    const CleanupService = require('./modules/llm_validation/services/cleanup.service');
    cron.schedule('0 2 * * *', () => CleanupService.runForAllTenants());
}
```

- [ ] **Step 6: Restart backend**, confirm startup log notes cron registration

- [ ] **Step 7: Commit**

---

## Chunk 10 — End-to-End Testing & Polish

### Task 10.1: Integration test

- [ ] **Step 1: Create `backend/src/modules/llm_validation/__tests__/e2e.test.js`**

Full flow against an in-memory Mongo replica set (or the dev DB behind a flag). Mock only the Gemini provider (not the routes, models, or engine). Steps:

1. Create a tenant + vendor + questionnaire + assessment in `Under Review`
2. POST upload a fixture PDF
3. Assert sanitizedDocument created and original file unlinked
4. POST approve-sanitization
5. POST run
6. Poll status until `completed`
7. Assert `llmSuggestion` populated on exactly the mocked responses
8. POST accept on one suggestion
9. Simulate admin approval via existing `approveAssessment`
10. Assert `findingPromotion.service.js` created a Risk (query the Risk collection)

- [ ] **Step 2: Run, confirm pass**

- [ ] **Step 3: Commit**

### Task 10.2: Manual smoke against a real Gemini key

- [ ] **Step 1: Set `GEMINI_API_KEY` locally, `LLM_VALIDATION_ENABLED=true`**
- [ ] **Step 2: Start backend + frontend**
- [ ] **Step 3: Walk through the 10-step flow from spec §7 as an Assessor user**
- [ ] **Step 4: Walk through as a Vendor user** — confirm upload panel is hidden
- [ ] **Step 5: Log every observed issue in progress file**

### Task 10.3: Corner-case walkthrough

Walk the 30-item table in spec §12. For each one, either (a) point to the test covering it, or (b) write a new test. Do NOT skip items. Check off each in the progress log.

### Task 10.4: Regression sweep

- [ ] Create a new vendor → inherent → vendor questionnaire → assessor review **without using AI** → approve → verify Risks created as before.
- [ ] Set `LLM_VALIDATION_ENABLED=false`, restart, repeat — no visible change to UX, all routes 503.

### Task 10.5: Docs

- [ ] **Step 1: Update `backend/README.md`** (if it exists) with a short "LLM Validation" section pointing to the spec
- [ ] **Step 2: Add a one-paragraph note to `CHANGELOG.md`** if the repo keeps one

### Task 10.6: Final commit + PR prep

- [ ] **Step 1: Squash review** — `git log feat/llm-validation --oneline` to review commit history
- [ ] **Step 2: Self-review diff against spec** — skim every spec section and confirm a task exists for it
- [ ] **Step 3: Push branch, open PR** (ask user before pushing) with description pointing to both design and plan files
- [ ] **Step 4: Hand off to user for review**

---

## Appendix A — Files Created / Modified Summary

**Backend — Created:**
- `src/modules/llm_validation/models/ValidationJob.js`
- `src/modules/llm_validation/models/SanitizedDocument.js`
- `src/modules/llm_validation/services/documentParser.service.js`
- `src/modules/llm_validation/services/sanitization.service.js`
- `src/modules/llm_validation/services/retrieval.service.js`
- `src/modules/llm_validation/services/llmProvider.service.js`
- `src/modules/llm_validation/services/providers/gemini.provider.js`
- `src/modules/llm_validation/services/validationEngine.service.js`
- `src/modules/llm_validation/services/cleanup.service.js`
- `src/modules/llm_validation/routes/validation.routes.js`
- `src/modules/llm_validation/middleware/uploadMiddleware.js`
- `src/modules/llm_validation/utils/regexPatterns.js`
- `src/modules/llm_validation/utils/promptBuilder.js`
- `src/modules/llm_validation/utils/tokenCounter.js`
- `src/modules/llm_validation/utils/costCalculator.js`
- `__tests__/` files alongside each
- `__fixtures__/sample.pdf`, `sample.docx`

**Backend — Modified:**
- `.env`, `.env.example` (new env vars)
- `src/app.js` (route registration + cron + reap job)
- `src/modules/assessments/models/Assessment.js` (`llmSuggestion` subfield)
- `src/modules/vendors/models/Vendor.js` (`aliases` field)
- `src/security/middleware/AuthGuard.js` (new permission)
- `src/modules/access_control/services/auth.service.js` (expose feature flag to client — already on modified list in git status)

**Frontend — Created:**
- `src/components/llm-validation/UploadComplianceDocument.tsx`
- `src/components/llm-validation/SanitizationReviewModal.tsx`
- `src/components/llm-validation/ValidationRunButton.tsx`
- `src/components/llm-validation/SuggestionChip.tsx`
- `src/components/llm-validation/DismissSuggestionDialog.tsx`
- `src/services/llmValidation.api.ts`

**Frontend — Modified:**
- `src/pages/AssessmentDetail.tsx` (sidebar panel + polling)
- `src/components/AssessmentLifecycleStages.tsx` (thread suggestions prop)
- `src/components/QuestionnaireForm.tsx` (render chip)
- `src/contexts/AuthContext.tsx` (mirror permission + feature flag)

**Must NOT be modified (safety rail):**
- `src/modules/risks/services/findingPromotion.service.js`
- `src/modules/risks/models/Risk.js`
- Any existing Risk Register code path

---

## Appendix B — Corner Case → Task Mapping

| # | Corner case (spec §12) | Covered by |
|---|------------------------|------------|
| 1 | Unknown vendor aliases | Task 3.4 (Pass C) + 3.6 (verification sweep) |
| 2 | No website / no contract | Task 3.2 (_buildDenyList handles nulls) + 3.4 |
| 3 | LLM hallucinates a quote | Task 4.5 (GeminiProvider `_verifyQuote`) |
| 4 | Malformed JSON | Task 4.5 (responseSchema + retry) |
| 5 | Timeouts / 429s | Task 4.5 (`_callWithRetry`) |
| 6 | Budget cap mid-run | Task 6.1 (budget test) |
| 7 | Status change mid-run | Task 6.1 (status-change test) |
| 8 | Concurrent run clicks | Task 7.3 (run route concurrency check) |
| 9 | Reassessment open-risk lock | Task 6.1 (reassessment-lock test) |
| 10 | Corrupted PDF | Task 2.2 (parser error test) |
| 11 | Scanned PDF | Task 2.2 (empty-text warning) |
| 12 | File > 25 MB | Task 7.2 (upload middleware size test) |
| 13 | Unsupported type | Task 7.2 (fileFilter test) |
| 14 | Prompt injection | Task 4.2 (promptBuilder delimiter wrap) |
| 15 | Disk full | Task 7.2 (multer error surfacing) |
| 16 | Missing API key | Task 0 (flag check) + 4.5 (null client handling) |
| 17 | Leftover PII post-sanitize | Task 3.6 (verification + confidence cap) |
| 18 | Assessor changes severity post-accept | Behavior: allowed, covered by Task 8.2 chip Accept handler leaving dropdown editable |
| 19 | Vendor uploads | Task 7.1 (permission test excludes Vendor) |
| 20 | Assessment deleted mid-job | Task 6.1 (engine try/catch on missing assessment) |
| 21 | Backend crash mid-job | Task 6.2 (`reapStaleJobs`) |
| 22 | Cross-tenant LLM cache | Task 4.2 (promptBuilder prepends assessment ID) |
| 23 | Flag disabled mid-job | Task 6.1 (running jobs complete naturally; new ones 503 in Task 7.3) |
| 24 | Very long question text | Task 6.1 (per-call budget check) |
| 25 | Rerun preserves accepted | Task 6.1 (preserve-accepted test) |
| 26 | Non-text answer shapes | Task 4.2 (promptBuilder JSON.stringify fallback) |
| 27 | Grouped questionnaire | Task 6.1 (flat response iteration works) |
| 28 | Two concurrent assessors | Accepted behavior: last-writer-wins on `llmSuggestion.status` |
| 29 | Gemini outage | Task 4.5 retry → "unavailable" note |
| 30 | All-None outcome | Task 6.1 (engine handles null findings without error) |

---

**End of Implementation Plan v2**
