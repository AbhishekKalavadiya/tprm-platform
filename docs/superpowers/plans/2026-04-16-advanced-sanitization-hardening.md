# Advanced Sanitization Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate remaining identity leakage vectors in the sanitization pipeline by adding product/trademark detection, PDF metadata stripping, header/footer deduplication, fuzzy OCR-error matching, URL fragment handling, contextual deanonymization phrases, and certificate/ID masking.

**Architecture:** Six new detection layers integrated into the existing 5-pass pipeline. Product names and contextual phrases use a new dictionary lookup (Pass A deny-list expansion). PDF metadata is stripped pre-parse. Header/footer dedup, fuzzy matching, URL fragments, and certificate IDs are added as new sub-passes within existing passes or as a new Pass F post-verification sweep.

**Tech Stack:** Node.js, compromise.js (existing), pdf-parse (existing), Levenshtein distance (new `fastest-levenshtein` npm package for fuzzy matching)

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `backend/src/modules/llm_validation/utils/productDictionary.js` | Product/trademark-to-parent-company mapping dictionary |
| Create | `backend/src/modules/llm_validation/services/pdfMetadataStripper.service.js` | Strip PDF metadata fields (author, title, creator, producer, keywords) before text extraction |
| Create | `backend/src/modules/llm_validation/services/headerFooterDedup.service.js` | Detect and normalize repeated header/footer lines across pages |
| Create | `backend/src/modules/llm_validation/utils/fuzzyMatcher.js` | Levenshtein-based fuzzy matching for OCR-corrupted org names |
| Create | `backend/src/modules/llm_validation/utils/certificatePatterns.js` | Regex patterns for certificate numbers, report IDs, registration numbers |
| Modify | `backend/src/modules/llm_validation/utils/socDictionary.js` | Add `CONTEXTUAL_IDENTITY_PHRASES` dictionary (deanonymization phrases) |
| Modify | `backend/src/modules/llm_validation/services/sanitization.service.js` | Integrate all six new detection layers into the pipeline |
| Modify | `backend/src/modules/llm_validation/services/documentParser.service.js` | Add metadata stripping before text extraction |
| Modify | `backend/src/modules/llm_validation/services/nerDetector.service.js` | Add product-name dictionary matching layer |
| Modify | `backend/src/modules/llm_validation/utils/regexPatterns.js` | Add certificate/ID patterns, URL fragment pattern |
| Modify | `backend/src/modules/llm_validation/utils/mergeSpans.js` | Add `fuzzy_match` source priority |
| Modify | `backend/src/modules/llm_validation/models/Detection.js` | Add new `detectorSource` enum values |
| Modify | `backend/src/modules/llm_validation/models/SanitizedDocument.js` | Add new `source` enum values for MaskingEntry |

---

## Task 1: Product/Trademark Dictionary

Product names like "Oracle Database", "Java SE", "MySQL", "PeopleSoft" identify the parent company even when "Oracle" itself is masked. This task creates a dictionary mapping products to parent orgs.

**Files:**
- Create: `backend/src/modules/llm_validation/utils/productDictionary.js`
- Modify: `backend/src/modules/llm_validation/services/nerDetector.service.js`
- Modify: `backend/src/modules/llm_validation/utils/mergeSpans.js`

- [ ] **Step 1: Create the product dictionary file**

```js
// backend/src/modules/llm_validation/utils/productDictionary.js

/**
 * =============================================================================
 * Product / Trademark Dictionary (LLM Validation Module)
 * =============================================================================
 *
 * Maps product names and trademarks to their parent companies.
 * When a product name is detected, it is masked as [PRODUCT] to prevent
 * identifying the vendor through its products.
 *
 * Format: { product: string, parent: string }
 * The `parent` field is informational (for audit trail); the product name
 * itself is what gets matched and masked.
 *
 * Entries are sorted longest-first at export time to prevent substring
 * collisions (e.g. "Oracle Database" before "Oracle").
 */

const PRODUCT_TRADEMARKS = [
    // Oracle ecosystem
    { product: 'Oracle Database', parent: 'Oracle' },
    { product: 'Oracle Fusion Middleware', parent: 'Oracle' },
    { product: 'Oracle E-Business Suite', parent: 'Oracle' },
    { product: 'Oracle Exadata', parent: 'Oracle' },
    { product: 'Oracle RAC', parent: 'Oracle' },
    { product: 'Oracle WebLogic', parent: 'Oracle' },
    { product: 'Oracle GoldenGate', parent: 'Oracle' },
    { product: 'PeopleSoft', parent: 'Oracle' },
    { product: 'JD Edwards', parent: 'Oracle' },
    { product: 'Siebel', parent: 'Oracle' },
    { product: 'NetSuite', parent: 'Oracle' },
    { product: 'MySQL', parent: 'Oracle' },
    { product: 'Java SE', parent: 'Oracle' },
    { product: 'Java EE', parent: 'Oracle' },
    { product: 'VirtualBox', parent: 'Oracle' },
    { product: 'GraalVM', parent: 'Oracle' },

    // AWS ecosystem
    { product: 'Amazon S3', parent: 'Amazon' },
    { product: 'Amazon EC2', parent: 'Amazon' },
    { product: 'Amazon RDS', parent: 'Amazon' },
    { product: 'Amazon Lambda', parent: 'Amazon' },
    { product: 'Amazon ECS', parent: 'Amazon' },
    { product: 'Amazon EKS', parent: 'Amazon' },
    { product: 'Amazon CloudFront', parent: 'Amazon' },
    { product: 'Amazon DynamoDB', parent: 'Amazon' },
    { product: 'Amazon Redshift', parent: 'Amazon' },
    { product: 'Amazon Aurora', parent: 'Amazon' },
    { product: 'Amazon SQS', parent: 'Amazon' },
    { product: 'Amazon SNS', parent: 'Amazon' },
    { product: 'Amazon CloudWatch', parent: 'Amazon' },
    { product: 'Amazon GuardDuty', parent: 'Amazon' },
    { product: 'AWS Lambda', parent: 'Amazon' },
    { product: 'AWS CloudTrail', parent: 'Amazon' },
    { product: 'AWS IAM', parent: 'Amazon' },
    { product: 'AWS KMS', parent: 'Amazon' },
    { product: 'AWS WAF', parent: 'Amazon' },
    { product: 'AWS Config', parent: 'Amazon' },
    { product: 'AWS Shield', parent: 'Amazon' },

    // Microsoft / Azure ecosystem
    { product: 'Azure Active Directory', parent: 'Microsoft' },
    { product: 'Azure AD', parent: 'Microsoft' },
    { product: 'Microsoft Entra', parent: 'Microsoft' },
    { product: 'Azure DevOps', parent: 'Microsoft' },
    { product: 'Azure Sentinel', parent: 'Microsoft' },
    { product: 'Azure Key Vault', parent: 'Microsoft' },
    { product: 'Microsoft Defender', parent: 'Microsoft' },
    { product: 'Microsoft Intune', parent: 'Microsoft' },
    { product: 'Microsoft 365', parent: 'Microsoft' },
    { product: 'Office 365', parent: 'Microsoft' },
    { product: 'SQL Server', parent: 'Microsoft' },
    { product: 'Power BI', parent: 'Microsoft' },
    { product: 'SharePoint', parent: 'Microsoft' },
    { product: 'OneDrive', parent: 'Microsoft' },
    { product: 'Teams', parent: 'Microsoft' },
    { product: 'Dynamics 365', parent: 'Microsoft' },
    { product: 'Windows Server', parent: 'Microsoft' },
    { product: 'Active Directory', parent: 'Microsoft' },
    { product: 'BitLocker', parent: 'Microsoft' },

    // Google Cloud ecosystem
    { product: 'BigQuery', parent: 'Google' },
    { product: 'Google Kubernetes Engine', parent: 'Google' },
    { product: 'Cloud Spanner', parent: 'Google' },
    { product: 'Cloud Functions', parent: 'Google' },
    { product: 'Cloud Run', parent: 'Google' },
    { product: 'Google Workspace', parent: 'Google' },
    { product: 'Chronicle', parent: 'Google' },
    { product: 'Anthos', parent: 'Google' },
    { product: 'Firebase', parent: 'Google' },
    { product: 'reCAPTCHA', parent: 'Google' },

    // IBM ecosystem
    { product: 'IBM Db2', parent: 'IBM' },
    { product: 'IBM MQ', parent: 'IBM' },
    { product: 'IBM WebSphere', parent: 'IBM' },
    { product: 'IBM Maximo', parent: 'IBM' },
    { product: 'IBM QRadar', parent: 'IBM' },

    // Salesforce ecosystem
    { product: 'Salesforce CRM', parent: 'Salesforce' },
    { product: 'Heroku', parent: 'Salesforce' },
    { product: 'MuleSoft', parent: 'Salesforce' },
    { product: 'Tableau', parent: 'Salesforce' },
    { product: 'Slack', parent: 'Salesforce' },

    // ServiceNow
    { product: 'ServiceNow ITSM', parent: 'ServiceNow' },
    { product: 'ServiceNow ITOM', parent: 'ServiceNow' },
    { product: 'ServiceNow GRC', parent: 'ServiceNow' },

    // Security / identity products commonly in SOC reports
    { product: 'CrowdStrike Falcon', parent: 'CrowdStrike' },
    { product: 'CrowdStrike', parent: 'CrowdStrike' },
    { product: 'SentinelOne', parent: 'SentinelOne' },
    { product: 'Palo Alto Networks', parent: 'Palo Alto Networks' },
    { product: 'Prisma Cloud', parent: 'Palo Alto Networks' },
    { product: 'Cortex XDR', parent: 'Palo Alto Networks' },
    { product: 'Zscaler', parent: 'Zscaler' },
    { product: 'Fortinet', parent: 'Fortinet' },
    { product: 'FortiGate', parent: 'Fortinet' },
    { product: 'Qualys', parent: 'Qualys' },
    { product: 'Tenable', parent: 'Tenable' },
    { product: 'Nessus', parent: 'Tenable' },
    { product: 'Rapid7', parent: 'Rapid7' },
    { product: 'HashiCorp Vault', parent: 'HashiCorp' },
    { product: 'Terraform', parent: 'HashiCorp' },
    { product: 'Venafi', parent: 'Venafi' },
    { product: 'CyberArk', parent: 'CyberArk' },
    { product: 'BeyondTrust', parent: 'BeyondTrust' },
    { product: 'Thales', parent: 'Thales' },

    // Monitoring / DevOps
    { product: 'Datadog APM', parent: 'Datadog' },
    { product: 'Splunk Enterprise', parent: 'Splunk' },
    { product: 'Splunk SIEM', parent: 'Splunk' },
    { product: 'New Relic', parent: 'New Relic' },
    { product: 'PagerDuty', parent: 'PagerDuty' },
    { product: 'Jira', parent: 'Atlassian' },
    { product: 'Confluence', parent: 'Atlassian' },
    { product: 'Bitbucket', parent: 'Atlassian' },
    { product: 'GitHub', parent: 'Microsoft' },
    { product: 'GitLab', parent: 'GitLab' },
    { product: 'Jenkins', parent: 'Jenkins' },
    { product: 'CircleCI', parent: 'CircleCI' },

    // Data / Storage
    { product: 'Snowflake', parent: 'Snowflake' },
    { product: 'Databricks', parent: 'Databricks' },
    { product: 'MongoDB Atlas', parent: 'MongoDB' },
    { product: 'Elasticsearch', parent: 'Elastic' },
    { product: 'Redis Enterprise', parent: 'Redis' },
    { product: 'Confluent', parent: 'Confluent' },
    { product: 'Apache Kafka', parent: 'Confluent' }
];

// Sort longest-first for matching (prevents "Azure" matching before "Azure Active Directory")
const SORTED_PRODUCTS = [...PRODUCT_TRADEMARKS].sort((a, b) => b.product.length - a.product.length);

module.exports = { PRODUCT_TRADEMARKS, SORTED_PRODUCTS };
```

- [ ] **Step 2: Add product dictionary layer to NER detector**

In `backend/src/modules/llm_validation/services/nerDetector.service.js`, add a new import at the top:

```js
const { SORTED_PRODUCTS } = require('../utils/productDictionary');
```

Add a new constructor line after `this._cloudList`:

```js
this._productList = SORTED_PRODUCTS;
```

Add a new layer call in the `detect()` method, after the Layer 2 call:

```js
// Layer 2b: Product/trademark dictionary
entities.push(...this._productMatch(text));
```

Add the `_productMatch` method before the `_isPlaceholder` helper:

```js
// =========================================================================
// Layer 2b: Product/trademark dictionary
// =========================================================================

_productMatch(text) {
    const entities = [];

    for (const { product } of this._productList) {
        const escaped = product.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}\\b`, 'gi');
        let match;
        while ((match = re.exec(text)) !== null) {
            if (this._isPlaceholder(match[0])) continue;
            entities.push({
                entityType: 'PRODUCT',
                value: match[0],
                start: match.index,
                end: match.index + match[0].length,
                confidence: 0.95,
                source: 'dictionary'
            });
        }
    }

    return entities;
}
```

- [ ] **Step 3: Add PRODUCT to Detection model enum**

In `backend/src/modules/llm_validation/models/Detection.js`, update the `entityType` comment (line 25-26) to include PRODUCT:

```js
// VENDOR_NAME, PERSON, EMAIL, PHONE, SSN, CREDIT_CARD, IP, URL,
// DOMAIN, ORG, ADDRESS, AUDITOR, LOCATION, REPORT_SUBJECT, DATE, PRODUCT, CERTIFICATE_ID, CONTEXTUAL
```

- [ ] **Step 4: Verify the product detection integrates with existing span merging**

The `_productMatch` method returns `source: 'dictionary'`, which already has priority 3 in `mergeSpans.js`. No changes needed to mergeSpans for this task.

Run a quick manual test: restart backend, re-upload an Oracle SOC report, and verify "Oracle Database" / "MySQL" / "PeopleSoft" instances get masked as `[PRODUCT_N]`.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/llm_validation/utils/productDictionary.js backend/src/modules/llm_validation/services/nerDetector.service.js backend/src/modules/llm_validation/models/Detection.js
git commit -m "feat(sanitization): add product/trademark dictionary for identity-leak prevention"
```

---

## Task 2: PDF Metadata Stripping

PDF metadata fields (Author, Title, Creator, Producer, Keywords, Subject) can contain company names. These are not part of the extracted text, so the current pipeline never sanitizes them. The sanitized text file should be metadata-free.

**Files:**
- Create: `backend/src/modules/llm_validation/services/pdfMetadataStripper.service.js`
- Modify: `backend/src/modules/llm_validation/services/documentParser.service.js`

- [ ] **Step 1: Create the PDF metadata stripper service**

```js
// backend/src/modules/llm_validation/services/pdfMetadataStripper.service.js

/**
 * =============================================================================
 * PDF Metadata Stripper (LLM Validation Module)
 * =============================================================================
 *
 * Extracts and removes identifying metadata from PDF files before text extraction.
 * PDF metadata fields (Author, Title, Creator, Producer, Keywords, Subject)
 * frequently contain company names, author names, and tool identifiers.
 *
 * This service:
 *   1. Reads metadata from the PDF buffer via pdf-parse
 *   2. Returns the metadata fields so they can be added to the deny-list
 *   3. The metadata is NOT included in the output text — it is stripped by
 *      only passing the text body to downstream processing
 */

const pdfParse = require('pdf-parse');

class PdfMetadataStripperService {
    /**
     * Extract metadata fields from a PDF buffer.
     * These values should be added to the sanitization deny-list.
     *
     * @param {Buffer} buffer - Raw PDF file
     * @returns {{ metadata: object, metadataTerms: Array<{value: string, type: string}> }}
     */
    async extractMetadata(buffer) {
        const result = await pdfParse(buffer);
        const info = result.info || {};
        const meta = result.metadata || {};

        const raw = {
            title: info.Title || meta?.get?.('dc:title') || '',
            author: info.Author || meta?.get?.('dc:creator') || '',
            subject: info.Subject || meta?.get?.('dc:subject') || '',
            creator: info.Creator || '',
            producer: info.Producer || '',
            keywords: info.Keywords || meta?.get?.('pdf:Keywords') || ''
        };

        const metadataTerms = [];

        // Extract meaningful terms from each metadata field
        for (const [field, value] of Object.entries(raw)) {
            if (!value || typeof value !== 'string') continue;
            const cleaned = value.trim();
            if (cleaned.length < 3 || cleaned.length > 200) continue;

            // Skip generic tool names (these don't leak identity)
            const genericTools = [
                'acrobat', 'adobe', 'microsoft word', 'libreoffice',
                'openoffice', 'latex', 'pdflatex', 'xelatex',
                'google docs', 'prince', 'wkhtmltopdf', 'fpdf',
                'reportlab', 'itext', 'phantom', 'chrome', 'firefox'
            ];
            if (genericTools.some(t => cleaned.toLowerCase().includes(t))) {
                // Still check if there's a company name embedded alongside the tool name
                // e.g. "Created by Oracle Corp using Adobe Acrobat"
                const withoutTool = genericTools.reduce(
                    (str, t) => str.replace(new RegExp(t, 'gi'), '').trim(),
                    cleaned
                );
                if (withoutTool.length >= 3) {
                    this._addTerms(metadataTerms, withoutTool, field);
                }
                continue;
            }

            this._addTerms(metadataTerms, cleaned, field);
        }

        return { metadata: raw, metadataTerms };
    }

    /**
     * Parse a metadata value into deny-list terms.
     * Handles comma-separated keywords, multi-word names, etc.
     */
    _addTerms(terms, value, field) {
        // For keywords field, split on commas/semicolons
        if (field === 'keywords') {
            const parts = value.split(/[,;]+/).map(p => p.trim()).filter(p => p.length >= 3);
            for (const part of parts) {
                terms.push({ value: part, type: 'PDF_METADATA' });
            }
            return;
        }

        // For author field, could be "John Smith" or "John Smith; Jane Doe"
        if (field === 'author') {
            const parts = value.split(/[,;]+/).map(p => p.trim()).filter(p => p.length >= 3);
            for (const part of parts) {
                terms.push({ value: part, type: 'PERSON' });
            }
            return;
        }

        // For title/subject/creator/producer — add whole value
        const entityType = (field === 'title' || field === 'subject') ? 'PDF_METADATA' : 'PDF_METADATA';
        terms.push({ value, type: entityType });
    }
}

module.exports = PdfMetadataStripperService;
```

- [ ] **Step 2: Integrate metadata stripping into document parser**

In `backend/src/modules/llm_validation/services/documentParser.service.js`, add import at top:

```js
const PdfMetadataStripperService = require('./pdfMetadataStripper.service');
```

Modify `_parsePdf` method to also extract metadata:

```js
async _parsePdf(buffer) {
    // Extract metadata for deny-list (stripped from output)
    const stripper = new PdfMetadataStripperService();
    const { metadata, metadataTerms } = await stripper.extractMetadata(buffer);

    const result = await pdfParse(buffer);
    const wrapped = this._wrapResult(result.text, result.numpages);

    // Attach metadata terms so sanitization can add them to deny-list
    wrapped.pdfMetadataTerms = metadataTerms;
    wrapped.pdfMetadataRaw = metadata;

    return wrapped;
}
```

- [ ] **Step 3: Pass metadata terms to sanitization service**

In `backend/src/modules/llm_validation/services/validationEngine.service.js`, update the `uploadAndSanitize` method. After the `parser.parse()` call (around line 129-130), pass metadata terms to sanitize:

```js
const parsed = await this.parser.parse(fileBuffer, file.mimetype);

// Sanitize (fully local — no LLM calls, no external API)
const sanitizer = new SanitizationService();
const sanitized = await sanitizer.sanitize(parsed.text, vendor, {
    pageCount: parsed.pageCount,
    pdfMetadataTerms: parsed.pdfMetadataTerms || []
});
```

- [ ] **Step 4: Use metadata terms in sanitization deny-list**

In `backend/src/modules/llm_validation/services/sanitization.service.js`, update the `sanitize()` method to pass metadata terms to `_buildDenyList`. Update the method signature:

In `_buildDenyList`, add after the `vendor.website` block (before the sort):

```js
// PDF metadata terms (author, title, subject, keywords)
if (Array.isArray(pdfMetadataTerms)) {
    for (const term of pdfMetadataTerms) {
        if (term.value && term.value.length >= 3) {
            terms.push(term);
        }
    }
}
```

Update `_buildDenyList` signature to accept `pdfMetadataTerms`:

```js
_buildDenyList(vendor, reportSubjects = [], pdfMetadataTerms = []) {
```

Update the call in `sanitize()`:

```js
const denyTerms = this._buildDenyList(vendor, reportSubjects, options.pdfMetadataTerms || []);
```

- [ ] **Step 5: Add PDF_METADATA to model enum comments**

In `backend/src/modules/llm_validation/models/Detection.js`, add `PDF_METADATA` to the entityType comment.

In `backend/src/modules/llm_validation/models/SanitizedDocument.js`, add `'pdf_metadata'` to MaskingEntrySchema source enum — actually, metadata terms use `source: 'deny_list'` since they go through Pass A, so no schema change is needed for source.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/llm_validation/services/pdfMetadataStripper.service.js backend/src/modules/llm_validation/services/documentParser.service.js backend/src/modules/llm_validation/services/validationEngine.service.js backend/src/modules/llm_validation/services/sanitization.service.js backend/src/modules/llm_validation/models/Detection.js
git commit -m "feat(sanitization): strip PDF metadata and add fields to deny-list"
```

---

## Task 3: Page Header/Footer Deduplication

SOC reports repeat company names in page headers/footers (e.g., "Oracle Cloud Infrastructure | SOC 3 Report" on every page). PDF text extraction sometimes fragments these, producing partial strings like `"Ora"` + `"cle Cloud"` that bypass word-boundary matching. This service detects repeated lines and normalizes them before sanitization.

**Files:**
- Create: `backend/src/modules/llm_validation/services/headerFooterDedup.service.js`
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js`

- [ ] **Step 1: Create the header/footer dedup service**

```js
// backend/src/modules/llm_validation/services/headerFooterDedup.service.js

/**
 * =============================================================================
 * Header/Footer Deduplication Service (LLM Validation Module)
 * =============================================================================
 *
 * SOC reports repeat company names, page numbers, and report titles in
 * page headers and footers. PDF text extraction often fragments these
 * across line breaks, producing partial strings that bypass word-boundary
 * regex matching.
 *
 * This service:
 *   1. Detects repeated short lines (likely headers/footers)
 *   2. Extracts unique terms from them for the deny-list
 *   3. Rejoins fragmented lines (e.g., "Ora-\ncle" → "Oracle")
 */

class HeaderFooterDedupService {
    /**
     * Analyze text for repeated header/footer lines and line-break fragments.
     *
     * @param {string} text - Full document text (pre-cleaned)
     * @param {number} pageCount - Number of pages in the document
     * @returns {{ dedupedText: string, headerFooterTerms: Array<{value: string, type: string}> }}
     */
    process(text, pageCount = 1) {
        const lines = text.split('\n');
        const headerFooterTerms = [];

        // Step 1: Find repeated short lines (likely page headers/footers)
        // A line appearing 3+ times (or >= pageCount/2 times) is a header/footer
        const lineCounts = {};
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.length < 5 || trimmed.length > 200) continue;
            // Normalize page numbers: "Page 1 of 50" → "Page N of N"
            const normalized = trimmed.replace(/\b\d+\b/g, 'N');
            lineCounts[normalized] = lineCounts[normalized] || { count: 0, original: trimmed };
            lineCounts[normalized].count++;
        }

        const repeatThreshold = Math.max(3, Math.floor(pageCount / 2));
        for (const [normalized, { count, original }] of Object.entries(lineCounts)) {
            if (count < repeatThreshold) continue;

            // Extract capitalized words/phrases from the repeated line
            // These are likely company names, report titles, etc.
            const words = original.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)*/g) || [];
            for (const word of words) {
                if (word.length >= 3) {
                    headerFooterTerms.push({ value: word, type: 'REPORT_SUBJECT' });
                }
            }
        }

        // Step 2: Rejoin hyphen-fragmented lines
        // PDF extractors split "Ora-\ncle" across lines
        let dedupedText = text.replace(/(\w)-\s*\n\s*(\w)/g, '$1$2');

        // Step 3: Rejoin lines where a word is split across a line break
        // without a hyphen (common in column-layout PDFs)
        // Pattern: lowercase letter at end of line + lowercase at start of next
        dedupedText = dedupedText.replace(/([a-z])\s*\n\s*([a-z])/g, '$1$2');

        return { dedupedText, headerFooterTerms };
    }
}

module.exports = HeaderFooterDedupService;
```

- [ ] **Step 2: Integrate header/footer dedup into sanitization pipeline**

In `backend/src/modules/llm_validation/services/sanitization.service.js`, add import at top:

```js
const HeaderFooterDedupService = require('./headerFooterDedup.service');
```

Add to constructor:

```js
this.headerFooterDedup = new HeaderFooterDedupService();
```

In the `sanitize()` method, after `_cleanPdfText` but before `_extractReportSubject`, add:

```js
// Detect and normalize repeated headers/footers + rejoin fragmented lines
const pageCount = options.pageCount || 1;
const { dedupedText, headerFooterTerms } = this.headerFooterDedup.process(cleanedText, pageCount);
if (headerFooterTerms.length > 0) {
    console.log(`[Sanitization] Header/footer terms detected: ${headerFooterTerms.map(t => t.value).join(', ')}`);
}
```

Then use `dedupedText` instead of `cleanedText` for the rest of the pipeline:

```js
// Auto-extract report subject company from document header
const reportSubjects = this._extractReportSubject(dedupedText);
```

And update the block segmentation call:

```js
const blocks = this.segmenter.segment(dedupedText, options);
```

Update `_buildDenyList` call to include header/footer terms:

```js
const denyTerms = this._buildDenyList(vendor, reportSubjects, options.pdfMetadataTerms || [], headerFooterTerms);
```

Update `_buildDenyList` signature:

```js
_buildDenyList(vendor, reportSubjects = [], pdfMetadataTerms = [], headerFooterTerms = []) {
```

Add after the pdfMetadataTerms block:

```js
// Header/footer repeated terms
for (const term of headerFooterTerms) {
    if (term.value && term.value.length >= 3) {
        terms.push(term);
    }
}
```

- [ ] **Step 3: Update the empty-blocks fallback to use dedupedText**

In `sanitize()`, update the fallback block (around line 63-72) to use `dedupedText`:

```js
if (blocks.length === 0) {
    blocks.push({
        blockIndex: 0,
        blockType: 'paragraph',
        text: dedupedText,
        startOffset: 0,
        endOffset: dedupedText.length,
        sectionLabel: '',
        pageHint: 1
    });
}
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/llm_validation/services/headerFooterDedup.service.js backend/src/modules/llm_validation/services/sanitization.service.js
git commit -m "feat(sanitization): detect repeated headers/footers and rejoin line-break fragments"
```

---

## Task 4: Fuzzy / OCR-Error Matching

PDF text extraction can produce OCR artifacts: `0racle` (zero for O), `Orac1e` (one for l), or font-encoding errors. This adds Levenshtein distance-based fuzzy matching to catch near-misses on deny-list terms.

**Files:**
- Create: `backend/src/modules/llm_validation/utils/fuzzyMatcher.js`
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js`
- Modify: `backend/src/modules/llm_validation/utils/mergeSpans.js`
- Modify: `backend/src/modules/llm_validation/models/Detection.js`
- Modify: `backend/src/modules/llm_validation/models/SanitizedDocument.js`

- [ ] **Step 1: Install fastest-levenshtein**

```bash
cd backend && npm install fastest-levenshtein
```

- [ ] **Step 2: Create the fuzzy matcher utility**

```js
// backend/src/modules/llm_validation/utils/fuzzyMatcher.js

/**
 * =============================================================================
 * Fuzzy Matcher (LLM Validation Module)
 * =============================================================================
 *
 * Levenshtein-based fuzzy matching for catching OCR-corrupted entity names.
 * Scans text for words that are within edit distance N of deny-list terms.
 *
 * Common OCR errors this catches:
 *   - "0racle" (zero for O)
 *   - "Orac1e" (one for l)
 *   - "Oracte" (t for l)
 *   - "Oraclé" (accented chars from encoding)
 */

const { distance } = require('fastest-levenshtein');

/**
 * Find fuzzy matches for deny-list terms in text.
 *
 * @param {string} text - Text to scan
 * @param {Array<{value: string, type: string}>} terms - Deny-list terms to match against
 * @param {object} options - { maxDistance: number (default 2), minTermLength: number (default 4) }
 * @returns {Array<{entityType: string, value: string, start: number, end: number, confidence: number, source: string, matchedTerm: string}>}
 */
function fuzzyMatch(text, terms, options = {}) {
    const maxDistance = options.maxDistance || 2;
    const minTermLength = options.minTermLength || 4;
    const detections = [];

    // Only fuzzy-match terms that are long enough (short terms produce too many false positives)
    const eligibleTerms = terms.filter(t => t.value && t.value.length >= minTermLength);
    if (eligibleTerms.length === 0) return detections;

    // Extract words from text (preserving positions)
    const wordRe = /[A-Za-z0-9][A-Za-z0-9'\-]{2,}/g;
    let wordMatch;
    const words = [];
    while ((wordMatch = wordRe.exec(text)) !== null) {
        words.push({ word: wordMatch[0], start: wordMatch.index, end: wordMatch.index + wordMatch[0].length });
    }

    // Also build sliding windows for multi-word terms
    // e.g., "Oracle Cloud" needs to match "0racle Cloud"
    for (const term of eligibleTerms) {
        const termWords = term.value.split(/\s+/);
        const termLen = term.value.length;

        if (termWords.length === 1) {
            // Single-word term: compare against individual words
            // Only allow distance proportional to word length
            const allowedDist = Math.min(maxDistance, Math.floor(term.value.length / 3));
            if (allowedDist < 1) continue;

            for (const { word, start, end } of words) {
                // Quick length filter: skip if too different in length
                if (Math.abs(word.length - term.value.length) > allowedDist) continue;

                const d = distance(word.toLowerCase(), term.value.toLowerCase());
                if (d > 0 && d <= allowedDist) {
                    // Exact matches are handled by deny-list; we only want near-misses
                    detections.push({
                        entityType: term.type,
                        value: word,
                        start,
                        end,
                        confidence: Math.max(0.6, 1 - (d / term.value.length)),
                        source: 'fuzzy_match',
                        matchedTerm: term.value
                    });
                }
            }
        } else {
            // Multi-word term: build text windows and compare
            for (let i = 0; i < words.length - termWords.length + 1; i++) {
                const windowWords = words.slice(i, i + termWords.length);
                const windowText = windowWords.map(w => w.word).join(' ');

                // Quick length filter
                if (Math.abs(windowText.length - termLen) > maxDistance) continue;

                const d = distance(windowText.toLowerCase(), term.value.toLowerCase());
                const allowedDist = Math.min(maxDistance, Math.floor(termLen / 4));
                if (d > 0 && d <= allowedDist) {
                    detections.push({
                        entityType: term.type,
                        value: text.substring(windowWords[0].start, windowWords[windowWords.length - 1].end),
                        start: windowWords[0].start,
                        end: windowWords[windowWords.length - 1].end,
                        confidence: Math.max(0.6, 1 - (d / termLen)),
                        source: 'fuzzy_match',
                        matchedTerm: term.value
                    });
                }
            }
        }
    }

    return detections;
}

module.exports = { fuzzyMatch };
```

- [ ] **Step 3: Add fuzzy_match to mergeSpans priority**

In `backend/src/modules/llm_validation/utils/mergeSpans.js`, add to `SOURCE_PRIORITY`:

```js
const SOURCE_PRIORITY = {
    'deny_list': 1,
    'regex': 2,
    'dictionary': 3,
    'compromise_ner': 4,
    'fuzzy_match': 4.5,
    'verification_sweep': 5
};
```

- [ ] **Step 4: Add fuzzy_match to Detection model source enum**

In `backend/src/modules/llm_validation/models/Detection.js`, update the `detectorSource` enum:

```js
detectorSource: {
    type: String,
    enum: ['deny_list', 'regex', 'dictionary', 'compromise_ner', 'fuzzy_match', 'verification_sweep'],
    required: true
},
```

- [ ] **Step 5: Add fuzzy_match to SanitizedDocument model source enum**

In `backend/src/modules/llm_validation/models/SanitizedDocument.js`, update the MaskingEntrySchema source enum:

```js
source: {
    type: String,
    enum: ['deny_list', 'regex', 'gemini_ner', 'compromise_ner', 'dictionary', 'fuzzy_match', 'verification_sweep'],
    required: true
},
```

- [ ] **Step 6: Integrate fuzzy matching into sanitization pipeline as Pass C.5**

In `backend/src/modules/llm_validation/services/sanitization.service.js`, add import:

```js
const { fuzzyMatch } = require('../utils/fuzzyMatcher');
```

In the block processing loop inside `sanitize()`, after the NER detection (Pass C) and before span merging (Pass D), add:

```js
// Pass C.5 — fuzzy match for OCR-corrupted deny-list terms
const fuzzyDetections = fuzzyMatch(block.text, denyTerms, { maxDistance: 2, minTermLength: 4 });
blockDetections.push(...fuzzyDetections);
```

- [ ] **Step 7: Commit**

```bash
git add backend/src/modules/llm_validation/utils/fuzzyMatcher.js backend/src/modules/llm_validation/services/sanitization.service.js backend/src/modules/llm_validation/utils/mergeSpans.js backend/src/modules/llm_validation/models/Detection.js backend/src/modules/llm_validation/models/SanitizedDocument.js
cd .. && git commit -m "feat(sanitization): add fuzzy/OCR-error matching via Levenshtein distance"
```

---

## Task 5: URL Fragment Leak Detection

When PDF text extraction splits a URL like `https://docs.oracle.com/en/cloud/...` across lines, the URL regex may only catch part of it, leaving `oracle.com` or `docs.oracle.com` as bare text. This task adds detection for org-name fragments inside partial URLs and bare domain fragments.

**Files:**
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js`

- [ ] **Step 1: Add URL fragment detection to Pass E verification sweep**

In `backend/src/modules/llm_validation/services/sanitization.service.js`, in the `_passE_verify` method, add a new check after the vendor domain check but before the report-subject leak check:

```js
// URL fragment leak check — catch org names inside partial/broken URLs
// Matches patterns like "oracle.com", "docs.oracle.com/path", "oracle.com/en/cloud"
const allDenyValues = [
    ...(vendor.name ? [vendor.name] : []),
    ...(Array.isArray(vendor.aliases) ? vendor.aliases : []),
    ...reportSubjects.map(s => s.value)
].filter(v => v && v.length >= 3);

for (const orgName of allDenyValues) {
    const escaped = orgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match org name embedded in domain-like patterns: "orgname.com", "sub.orgname.com", etc.
    const domainRe = new RegExp(`(?:[a-z0-9.-]*\\.)?${escaped.toLowerCase()}\\.(?:com|org|net|io|co|cloud|dev|ai)(?:\\/[^\\s]*)?`, 'gi');
    const domainMatches = out.match(domainRe) || [];
    if (domainMatches.length > 0) {
        for (const frag of domainMatches) {
            out = out.replace(new RegExp(frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '[VENDOR_DOMAIN]');
            metadata.push({ type: 'DOMAIN', placeholder: '[VENDOR_DOMAIN]', source: 'verification_sweep', positions: [] });
            extraDetections.push({ blockIndex: null, entityType: 'DOMAIN', detectedText: frag, tokenValue: '[VENDOR_DOMAIN]', startIndex: null, endIndex: null, confidence: 0.90, detectorSource: 'verification_sweep' });
        }
        leakCounts.vendorDomain += domainMatches.length;
        leakCounts.pii += domainMatches.length;
        warnings.push(`Verification sweep caught ${domainMatches.length} URL fragment(s) containing "${orgName}"`);
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/llm_validation/services/sanitization.service.js
git commit -m "feat(sanitization): detect org names inside partial URL fragments"
```

---

## Task 6: Contextual Deanonymization Phrases

Even with all names masked, phrases like "the world's largest database company" or specific office addresses ("500 Oracle Parkway") can identify the organization. This adds a curated dictionary of identifying contextual phrases.

**Files:**
- Modify: `backend/src/modules/llm_validation/utils/socDictionary.js`
- Modify: `backend/src/modules/llm_validation/services/nerDetector.service.js`

- [ ] **Step 1: Add CONTEXTUAL_IDENTITY_PHRASES to socDictionary**

In `backend/src/modules/llm_validation/utils/socDictionary.js`, add before the `module.exports`:

```js
/**
 * Phrases that can identify an organization even without naming it directly.
 * These include:
 *   - Famous headquarters addresses
 *   - Well-known taglines or slogans
 *   - Unique product descriptions that are publicly attributable
 *
 * Each entry: { phrase: string, type: string }
 * type is the entityType to assign when masking.
 */
const CONTEXTUAL_IDENTITY_PHRASES = [
    // Headquarters addresses (famous ones that identify the company)
    { phrase: '500 Oracle Parkway', type: 'ADDRESS' },
    { phrase: 'Oracle Parkway', type: 'ADDRESS' },
    { phrase: 'Redwood Shores', type: 'ADDRESS' },
    { phrase: 'Redwood City', type: 'ADDRESS' },
    { phrase: 'One Microsoft Way', type: 'ADDRESS' },
    { phrase: '410 Terry Avenue', type: 'ADDRESS' },
    { phrase: '1600 Amphitheatre Parkway', type: 'ADDRESS' },
    { phrase: 'Mountain View, CA', type: 'ADDRESS' },
    { phrase: '1 Hacker Way', type: 'ADDRESS' },
    { phrase: 'Menlo Park, CA', type: 'ADDRESS' },
    { phrase: '1 Apple Park Way', type: 'ADDRESS' },
    { phrase: 'Cupertino, CA', type: 'ADDRESS' },
    { phrase: '2788 San Tomas Expressway', type: 'ADDRESS' },
    { phrase: 'Armonk, NY', type: 'ADDRESS' },
    { phrase: 'Salesforce Tower', type: 'ADDRESS' },
    { phrase: 'Dreamforce', type: 'ORG' },

    // Building / campus names
    { phrase: 'Ellison Building', type: 'ADDRESS' },
    { phrase: 'Building 10', type: 'ADDRESS' },

    // Registration / legal identifiers that are publicly searchable
    // (Specific stock tickers as they identify companies)
    { phrase: 'NYSE: ORCL', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: MSFT', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: AMZN', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: GOOGL', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: META', type: 'CONTEXTUAL' },
    { phrase: 'NYSE: IBM', type: 'CONTEXTUAL' },
    { phrase: 'NYSE: CRM', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: AAPL', type: 'CONTEXTUAL' },
    { phrase: 'NYSE: NOW', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: OKTA', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: SNOW', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: CRWD', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: ZS', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: PANW', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: DDOG', type: 'CONTEXTUAL' },
    { phrase: 'NASDAQ: SPLK', type: 'CONTEXTUAL' },

    // Stock tickers alone (without exchange prefix)
    { phrase: 'ticker symbol ORCL', type: 'CONTEXTUAL' },
    { phrase: 'ticker: ORCL', type: 'CONTEXTUAL' },

    // Well-known taglines / descriptions that identify specific companies
    { phrase: 'autonomous database', type: 'PRODUCT' },
    { phrase: 'Think Different', type: 'CONTEXTUAL' },
    { phrase: 'Don\'t Be Evil', type: 'CONTEXTUAL' }
];
```

Update the `module.exports`:

```js
module.exports = {
    AUDITOR_FIRMS,
    SIGNATORY_TITLES,
    CLOUD_PROVIDERS,
    SOC_SECTION_PATTERNS,
    SIGNATORY_CONTEXT_PATTERNS,
    CONTEXTUAL_IDENTITY_PHRASES
};
```

- [ ] **Step 2: Add contextual phrase matching to NER detector**

In `backend/src/modules/llm_validation/services/nerDetector.service.js`, add to imports:

```js
const {
    AUDITOR_FIRMS,
    CLOUD_PROVIDERS,
    SIGNATORY_CONTEXT_PATTERNS,
    CONTEXTUAL_IDENTITY_PHRASES
} = require('../utils/socDictionary');
```

Add to constructor:

```js
this._contextualPhrases = [...CONTEXTUAL_IDENTITY_PHRASES].sort((a, b) => b.phrase.length - a.phrase.length);
```

Add new layer call in `detect()`, after Layer 4:

```js
// Layer 5: Contextual identity phrases
entities.push(...this._contextualPhraseMatch(text));
```

Add the method before `_isPlaceholder`:

```js
// =========================================================================
// Layer 5: Contextual identity phrases
// =========================================================================

_contextualPhraseMatch(text) {
    const entities = [];

    for (const { phrase, type } of this._contextualPhrases) {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}\\b`, 'gi');
        let match;
        while ((match = re.exec(text)) !== null) {
            if (this._isPlaceholder(match[0])) continue;
            entities.push({
                entityType: type,
                value: match[0],
                start: match.index,
                end: match.index + match[0].length,
                confidence: 0.90,
                source: 'dictionary'
            });
        }
    }

    return entities;
}
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/llm_validation/utils/socDictionary.js backend/src/modules/llm_validation/services/nerDetector.service.js
git commit -m "feat(sanitization): add contextual identity phrases (HQ addresses, tickers, taglines)"
```

---

## Task 7: Certificate / Report ID Masking

SOC reports contain certificate numbers, report IDs, engagement numbers, and AICPA registration numbers that are publicly searchable back to the company. This adds regex patterns to detect and mask them.

**Files:**
- Create: `backend/src/modules/llm_validation/utils/certificatePatterns.js`
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js`

- [ ] **Step 1: Create certificate patterns file**

```js
// backend/src/modules/llm_validation/utils/certificatePatterns.js

/**
 * =============================================================================
 * Certificate / Report ID Patterns (LLM Validation Module)
 * =============================================================================
 *
 * Regex patterns for SOC report identifiers that could be used to
 * trace the report back to the specific organization:
 *   - Report/engagement numbers
 *   - AICPA registration numbers
 *   - ISO certificate numbers
 *   - SOC report reference IDs
 *   - Audit firm engagement/reference codes
 */

const CERTIFICATE_PATTERNS = [
    {
        name: 'ENGAGEMENT_NUMBER',
        // "Engagement No. 12345" or "Engagement #ABC-2024-001"
        re: /(?:Engagement|Report|Reference|Certificate|Ref)\s*(?:No\.?|#|Number|ID)\s*:?\s*([A-Z0-9][\w\-/.]{3,30})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'AICPA_PEER_REVIEW',
        // AICPA peer review / firm numbers
        re: /(?:AICPA|Peer\s+Review)\s*(?:No\.?|#|Number|ID|Firm)\s*:?\s*(\d[\d\-]{3,20})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'ISO_CERTIFICATE',
        // ISO certificate numbers: "Certificate No. ISO-12345-2024"
        re: /(?:ISO|Certificate)\s*(?:No\.?|#|Number)\s*:?\s*([A-Z]{2,5}[\-/]\d{3,10}(?:[\-/]\d{2,4})?)/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'SOC_REPORT_ID',
        // "SOC 2 Type II Report ID: ABC-SOC2-2024-001"
        re: /(?:SOC\s*[123]|Type\s*(?:I|II|1|2))\s*(?:Report)?\s*(?:ID|No\.?|#|Number)\s*:?\s*([A-Z0-9][\w\-/.]{3,30})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'DUNS_NUMBER',
        // D-U-N-S / DUNS number: "DUNS: 12-345-6789"
        re: /(?:D-?U-?N-?S|DUNS)\s*(?:No\.?|#|Number)?\s*:?\s*(\d[\d\-]{7,12})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'EIN_TAX_ID',
        // Employer Identification Number: "EIN: 12-3456789"
        re: /(?:EIN|Tax\s*ID|Employer\s*Identification)\s*(?:No\.?|#|Number)?\s*:?\s*(\d{2}-\d{7})/gi,
        type: 'CERTIFICATE_ID'
    },
    {
        name: 'AUDIT_REFERENCE',
        // Generic audit reference codes: "Ref: AUD-2024-0456"
        re: /(?:Audit|Assessment)\s*(?:Ref|Reference|ID|No\.?|#)\s*:?\s*([A-Z]{2,5}[\-]\d{4}[\-]\d{2,6})/gi,
        type: 'CERTIFICATE_ID'
    }
];

module.exports = { CERTIFICATE_PATTERNS };
```

- [ ] **Step 2: Integrate certificate patterns into Pass B (regex detection)**

In `backend/src/modules/llm_validation/services/sanitization.service.js`, add import:

```js
const { CERTIFICATE_PATTERNS } = require('../utils/certificatePatterns');
```

In the `_passB_regex` method, add after the existing patternList loop:

```js
// Certificate / report ID patterns
for (const { re, type } of CERTIFICATE_PATTERNS) {
    // Clone regex to reset lastIndex
    const regex = new RegExp(re.source, re.flags);
    let m;
    while ((m = regex.exec(text)) !== null) {
        // Capture group 1 contains the actual ID value
        const idValue = m[1] || m[0];
        const idStart = m.index + m[0].indexOf(idValue);
        const idEnd = idStart + idValue.length;

        detections.push({
            entityType: type,
            value: idValue,
            start: idStart,
            end: idEnd,
            confidence: 0.90,
            source: 'regex'
        });
    }
}
```

- [ ] **Step 3: Add CERTIFICATE_ID to model enums**

Already done in Task 1 Step 3 (the entityType comment update).

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/llm_validation/utils/certificatePatterns.js backend/src/modules/llm_validation/services/sanitization.service.js
git commit -m "feat(sanitization): mask certificate numbers, report IDs, EINs, DUNS numbers"
```

---

## Task 8: Integration Verification

Final task to ensure all six layers work together without conflicts.

**Files:**
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js` (verify final state)

- [ ] **Step 1: Verify the complete sanitize() method flow**

Read through the full `sanitize()` method and confirm the pipeline order is:

1. `_cleanPdfText()` — fix encoding artifacts
2. `headerFooterDedup.process()` — normalize headers/footers, rejoin fragments
3. `_extractReportSubject()` — auto-detect org name from headers
4. `segmenter.segment()` — split into blocks
5. `_buildDenyList()` — combine vendor info + report subjects + PDF metadata + header/footer terms
6. Per-block:
   - Pass A: `_passA_denyList()` — deny-list matching
   - Pass B: `_passB_regex()` — PII regex + certificate patterns
   - Pass C: `nerDetector.detect()` — compromise NER + dictionary + products + contextual phrases
   - Pass C.5: `fuzzyMatch()` — OCR-error fuzzy matching
   - Pass D: `mergeSpans()` — resolve overlapping detections
   - Apply masking
7. `segmenter.reassemble()` — rejoin blocks
8. Pass E: `_passE_verify()` — final verification sweep including URL fragment detection

- [ ] **Step 2: Update the file header comment to reflect new passes**

Update the comment at the top of `sanitization.service.js`:

```js
/**
 * =============================================================================
 * Sanitization Service (LLM Validation Module)
 * =============================================================================
 *
 * 7-layer PII/PHI sanitization pipeline with block-level processing:
 *   Pre-processing — PDF metadata stripping (in documentParser)
 *                   — Header/footer deduplication + line-break fragment rejoining
 *   Pass A — Known deny-list masking (vendor name, contacts, aliases, report subjects,
 *            PDF metadata fields, header/footer terms)
 *   Pass B — Regex PII masking (email, phone, SSN, CC, IP, URL, domain, address,
 *            certificate/report IDs, EIN, DUNS)
 *   Pass C — Local NER detection (compromise.js + SOC dictionaries + product/trademark
 *            dictionary + contextual identity phrases — NO external API)
 *   Pass C.5 — Fuzzy/OCR-error matching (Levenshtein distance on deny-list terms)
 *   Pass D — Span merging + unified masking of all detections from A/B/C/C.5
 *   Pass E — Verification sweep (URL fragments, report subjects, vendor names) +
 *            confidence scoring on reassembled text
 *
 * SECURITY: Zero text is sent to any external LLM during sanitization.
 * All detection happens locally in Node.js.
 */
```

- [ ] **Step 3: Final commit**

```bash
git add backend/src/modules/llm_validation/services/sanitization.service.js
git commit -m "docs(sanitization): update pipeline documentation to reflect all 7 layers"
```

- [ ] **Step 4: Manual end-to-end test**

Restart the backend and test with the Oracle SOC report:
1. Upload the Oracle SOC 3 report
2. In the Sanitization Review modal, search for "Oracle" — expect 0 matches
3. Search for "MySQL", "PeopleSoft", "Java SE" — expect 0 matches
4. Search for "500 Oracle Parkway", "Redwood Shores" — expect 0 matches
5. Check that the entity count is higher than the previous 685
6. Confirm confidence is still 100% (or close)
7. Approve and verify validation still works end-to-end
