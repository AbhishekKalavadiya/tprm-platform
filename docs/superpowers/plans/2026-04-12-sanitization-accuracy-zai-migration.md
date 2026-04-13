# Sanitization Accuracy Improvements + z.ai Migration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve document sanitization accuracy with block segmentation, local NER (compromise.js), span merging, detection records, enhanced SOC dictionaries, and migrate the LLM provider from Google Gemini to z.ai (GLM models) — ensuring zero unmasked text ever reaches any external LLM.

**Architecture:** The sanitization pipeline gains block-level processing (split doc into paragraphs/tables/headings before detection), a local NER detector using `compromise` npm package + SOC-specific dictionaries (no external API calls), and a span-merging utility that resolves overlapping detections by priority. A new `zai.provider.js` replaces Gemini for the validation step, using the OpenAI-compatible SDK pointed at `https://api.z.ai/api/paas/v4/`. The existing Gemini NER pass (Pass C) is replaced entirely with local-only detection — no text leaves the machine during sanitization.

**Tech Stack:** Node.js, Express, MongoDB (multi-tenant factory pattern), `compromise` (NER), `openai` npm package (z.ai client), existing `natural` (BM25 retrieval)

---

## File Structure

### New files
| File | Responsibility |
|---|---|
| `backend/src/modules/llm_validation/services/blockSegmenter.service.js` | Split extracted text into typed blocks (heading, paragraph, table_row, list_item) with page numbers and offsets |
| `backend/src/modules/llm_validation/services/nerDetector.service.js` | Local NER using `compromise` + enhanced dictionary lookups. No external API calls. |
| `backend/src/modules/llm_validation/utils/mergeSpans.js` | Sort detections by offset, resolve overlaps by priority (deny-list > regex > dictionary > NER) |
| `backend/src/modules/llm_validation/utils/socDictionary.js` | Curated dictionaries: auditor firms, SOC section patterns, common signatory titles, cloud provider names |
| `backend/src/modules/llm_validation/models/Detection.js` | Per-tenant MongoDB model storing individual detections with offsets, confidence, source, token value |
| `backend/src/modules/llm_validation/services/providers/zai.provider.js` | z.ai provider using OpenAI-compatible SDK. Handles `analyze()` for validation. No `extractEntities()`. |

### Modified files
| File | What changes |
|---|---|
| `backend/src/modules/llm_validation/services/sanitization.service.js` | Refactored to accept blocks, use local NER, call span merger, write Detection records. Pass C no longer calls any LLM. |
| `backend/src/modules/llm_validation/services/validationEngine.service.js` | Use z.ai provider. Remove `extractEntities` from sanitization provider dependency. Update rate-limit defaults for z.ai. |
| `backend/src/modules/llm_validation/services/llmProvider.service.js` | Add `'zai'` case, make it the default provider |
| `backend/src/modules/llm_validation/models/SanitizedDocument.js` | Add `'compromise_ner'` and `'dictionary'` to MaskingEntrySchema source enum |
| `backend/src/modules/llm_validation/utils/regexPatterns.js` | Add `PERSON_TITLE` pattern for "Dr. / Mr. / Mrs. / CEO / CTO" prefixed names |
| `backend/.env.example` | Add z.ai env vars, keep Gemini vars commented out |
| `backend/package.json` | Add `compromise`, `openai` dependencies |

---

## Task 1: Install dependencies

**Files:**
- Modify: `backend/package.json`

- [ ] **Step 1: Install compromise and openai packages**

```bash
cd backend && npm install compromise openai
```

- [ ] **Step 2: Verify installation**

```bash
node -e "const nlp = require('compromise'); console.log('compromise:', typeof nlp); const { OpenAI } = require('openai'); console.log('openai:', typeof OpenAI);"
```

Expected: `compromise: function` and `openai: function`

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add compromise (local NER) and openai (z.ai client) dependencies"
```

---

## Task 2: SOC-specific dictionaries

**Files:**
- Create: `backend/src/modules/llm_validation/utils/socDictionary.js`

- [ ] **Step 1: Create the dictionary file**

```js
/**
 * =============================================================================
 * SOC-Specific Dictionaries (LLM Validation Module)
 * =============================================================================
 *
 * Curated word lists for SOC report sanitization.
 * These supplement regex and NER by catching domain-specific entities
 * that generic detectors miss.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

/**
 * Major audit / accounting firms that appear in SOC reports as auditors.
 * These should be masked as [AUDITOR] to prevent identifying the vendor's auditor.
 */
const AUDITOR_FIRMS = [
    // Big Four
    'Deloitte', 'Deloitte & Touche', 'Deloitte Touche Tohmatsu',
    'Ernst & Young', 'Ernst and Young', 'EY',
    'PricewaterhouseCoopers', 'PwC',
    'KPMG',
    // Large / mid-tier firms
    'BDO', 'BDO USA',
    'Grant Thornton',
    'RSM', 'RSM US',
    'Crowe', 'Crowe LLP', 'Crowe Horwath',
    'Baker Tilly',
    'CohnReznick',
    'Moss Adams',
    'Plante Moran',
    'Cherry Bekaert',
    'Wipfli',
    'Schellman', 'Schellman & Company',
    'A-LIGN',
    'Coalfire',
    'Prescient Assurance',
    'Tevora',
    'KirkpatrickPrice',
    'BARR Advisory',
    'Insight Assurance',
    'Armanino', 'Armanino LLP',
    'Aprio',
    'Forvis Mazars', 'Forvis',
    'WithumSmith+Brown', 'Withum'
];

/**
 * Common signatory / role titles that precede person names in SOC reports.
 * Used to improve person-name detection: "CEO John Smith" → mask "John Smith".
 */
const SIGNATORY_TITLES = [
    'CEO', 'CTO', 'CFO', 'CIO', 'CISO', 'COO', 'CPO', 'CSO', 'CDO',
    'VP', 'SVP', 'EVP',
    'President', 'Vice President',
    'Director', 'Managing Director',
    'Partner', 'Senior Partner', 'Managing Partner',
    'Principal', 'Senior Principal',
    'Controller', 'Comptroller',
    'Secretary', 'Treasurer',
    'General Counsel',
    'Chief Executive Officer', 'Chief Technology Officer',
    'Chief Financial Officer', 'Chief Information Officer',
    'Chief Information Security Officer', 'Chief Operating Officer',
    'Chief Privacy Officer', 'Chief Security Officer',
    'Chief Data Officer', 'Chief Compliance Officer',
    'Head of Security', 'Head of Engineering', 'Head of Compliance',
    'Head of IT', 'Head of Operations', 'Head of Risk',
    'Information Security Manager', 'IT Security Manager',
    'Compliance Manager', 'Risk Manager', 'Audit Manager'
];

/**
 * Major cloud / infrastructure providers. In SOC reports the subject company's
 * infrastructure vendor names are often mentioned and should be masked.
 */
const CLOUD_PROVIDERS = [
    'Amazon Web Services', 'AWS',
    'Microsoft Azure', 'Azure',
    'Google Cloud Platform', 'Google Cloud', 'GCP',
    'Oracle Cloud', 'Oracle Cloud Infrastructure', 'OCI',
    'IBM Cloud', 'IBM',
    'Alibaba Cloud',
    'DigitalOcean',
    'Rackspace',
    'Heroku',
    'Cloudflare',
    'Akamai',
    'Fastly',
    'Salesforce',
    'ServiceNow',
    'Workday',
    'Okta',
    'Auth0',
    'Datadog',
    'Splunk',
    'PagerDuty',
    'Twilio',
    'SendGrid',
    'Stripe',
    'Snowflake'
];

/**
 * SOC report section header patterns.
 * Used by blockSegmenter to identify section boundaries.
 */
const SOC_SECTION_PATTERNS = [
    /^Section\s+[IVXLCDM]+/i,
    /^(?:CC|A|PI|C|P)\d+(?:\.\d+)*/,                              // Control IDs: CC1.1, A1.2, PI1.1
    /^(?:Criteria|Control\s+Activity|Test(?:s)?\s+of)/i,
    /^(?:Description of|Management'?s?\s+Assertion)/i,
    /^(?:Independent\s+(?:Service\s+)?Auditor'?s?\s+Report)/i,
    /^(?:System\s+Description|Overview\s+of)/i,
    /^(?:Complementary\s+(?:User|Subservice)\s+Entity)/i,
    /^(?:Trust\s+Services?\s+Criteria|Applicable\s+Trust)/i,
    /^(?:Appendix|Exhibit|Attachment)\s+[A-Z0-9]/i
];

/**
 * Patterns that appear on SOC report title/signatory pages
 * and often surround person names or company names.
 */
const SIGNATORY_CONTEXT_PATTERNS = [
    /(?:Prepared\s+(?:by|for))\s+(.+?)(?:\n|,|\.|$)/gi,
    /(?:Signed|Approved)\s+(?:by)?\s*:?\s*(.+?)(?:\n|,|\.|$)/gi,
    /(?:Authorized\s+(?:by|representative))\s*:?\s*(.+?)(?:\n|,|\.|$)/gi,
    /(?:Respectfully\s+submitted)\s*,?\s*(.+?)(?:\n|$)/gi,
    /(?:Auditor|Examiner|Reviewer)\s*:?\s*(.+?)(?:\n|,|\.|$)/gi
];

module.exports = {
    AUDITOR_FIRMS,
    SIGNATORY_TITLES,
    CLOUD_PROVIDERS,
    SOC_SECTION_PATTERNS,
    SIGNATORY_CONTEXT_PATTERNS
};
```

- [ ] **Step 2: Verify the file loads**

```bash
cd backend && node -e "const d = require('./src/modules/llm_validation/utils/socDictionary'); console.log('Auditor firms:', d.AUDITOR_FIRMS.length); console.log('Cloud providers:', d.CLOUD_PROVIDERS.length); console.log('Signatory titles:', d.SIGNATORY_TITLES.length);"
```

Expected: counts for each array (e.g., Auditor firms: ~30+, Cloud providers: ~25+, Signatory titles: ~40+)

- [ ] **Step 3: Commit**

```bash
git add src/modules/llm_validation/utils/socDictionary.js
git commit -m "feat: add SOC-specific dictionaries for auditor firms, signatories, cloud providers"
```

---

## Task 3: Block Segmenter Service

**Files:**
- Create: `backend/src/modules/llm_validation/services/blockSegmenter.service.js`

- [ ] **Step 1: Create the block segmenter**

```js
/**
 * =============================================================================
 * Block Segmenter Service (LLM Validation Module)
 * =============================================================================
 *
 * Splits extracted document text into typed blocks before sanitization.
 * Each block carries metadata (type, page hint, offsets) so detection
 * passes can work on focused text units instead of one massive string.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { SOC_SECTION_PATTERNS } = require('../utils/socDictionary');

class BlockSegmenterService {
    /**
     * Segment extracted text into typed blocks.
     * @param {string} text - Full extracted text from documentParser
     * @param {object} options - { pageCount }
     * @returns {Block[]} Array of { blockIndex, blockType, text, startOffset, endOffset, pageHint, sectionLabel }
     */
    segment(text, options = {}) {
        if (!text || !text.trim()) return [];

        const lines = text.split('\n');
        const rawBlocks = [];
        let currentBlock = { type: 'paragraph', lines: [], sectionLabel: '', startLine: 0 };
        let globalOffset = 0;
        const lineOffsets = [];

        // Pre-compute line start offsets
        let offset = 0;
        for (const line of lines) {
            lineOffsets.push(offset);
            offset += line.length + 1; // +1 for \n
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();

            // Empty line — flush current block, start new paragraph
            if (!trimmed) {
                if (currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'paragraph', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i + 1 };
                }
                continue;
            }

            // Check if this line is a section heading
            const isHeading = this._isHeading(trimmed);
            if (isHeading) {
                // Flush previous block
                if (currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                }
                // Create heading block
                rawBlocks.push({
                    blockType: 'heading',
                    text: trimmed,
                    startOffset: lineOffsets[i],
                    endOffset: lineOffsets[i] + line.length,
                    sectionLabel: trimmed,
                    lineStart: i,
                    lineEnd: i
                });
                currentBlock = { type: 'paragraph', lines: [], sectionLabel: trimmed, startLine: i + 1 };
                continue;
            }

            // Check if this line looks like a table row (contains multiple | or tab separators)
            if (this._isTableRow(trimmed)) {
                if (currentBlock.type !== 'table_row' && currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'table_row', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
                }
                currentBlock.type = 'table_row';
                currentBlock.lines.push(i);
                continue;
            }

            // Check if this line is a list item
            if (this._isListItem(trimmed)) {
                if (currentBlock.type !== 'list_item' && currentBlock.lines.length > 0) {
                    rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                    currentBlock = { type: 'list_item', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
                }
                currentBlock.type = 'list_item';
                currentBlock.lines.push(i);
                continue;
            }

            // Default: paragraph
            if (currentBlock.type !== 'paragraph' && currentBlock.lines.length > 0) {
                rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
                currentBlock = { type: 'paragraph', lines: [], sectionLabel: currentBlock.sectionLabel, startLine: i };
            }
            currentBlock.type = 'paragraph';
            currentBlock.lines.push(i);
        }

        // Flush last block
        if (currentBlock.lines.length > 0) {
            rawBlocks.push(this._finalizeBlock(currentBlock, lineOffsets, lines));
        }

        // Assign block indices and page hints
        const pageCount = options.pageCount || 1;
        const totalChars = text.length;

        return rawBlocks.map((block, idx) => ({
            blockIndex: idx,
            blockType: block.blockType,
            text: block.text,
            startOffset: block.startOffset,
            endOffset: block.endOffset,
            sectionLabel: block.sectionLabel || '',
            pageHint: pageCount > 1
                ? Math.min(pageCount, Math.floor((block.startOffset / totalChars) * pageCount) + 1)
                : 1
        }));
    }

    /**
     * Reassemble blocks back into full text after per-block sanitization.
     * @param {Block[]} blocks - Array of blocks with .text property (sanitized)
     * @returns {string}
     */
    reassemble(blocks) {
        return blocks.map(b => b.text).join('\n\n');
    }

    // =========================================================================
    // Internal helpers
    // =========================================================================

    _finalizeBlock(current, lineOffsets, lines) {
        const lineIndices = current.lines;
        const firstLine = lineIndices[0];
        const lastLine = lineIndices[lineIndices.length - 1];
        const blockText = lineIndices.map(i => lines[i]).join('\n');

        return {
            blockType: current.type,
            text: blockText,
            startOffset: lineOffsets[firstLine],
            endOffset: lineOffsets[lastLine] + lines[lastLine].length,
            sectionLabel: current.sectionLabel || ''
        };
    }

    _isHeading(line) {
        // SOC-specific section patterns
        for (const pattern of SOC_SECTION_PATTERNS) {
            if (pattern.test(line)) return true;
        }
        // Markdown-style heading
        if (/^#{1,4}\s+/.test(line)) return true;
        // ALL-CAPS heading (at least 4 chars, mostly uppercase letters)
        if (line.length >= 4 && line.length <= 120) {
            const upper = line.replace(/[^A-Za-z]/g, '');
            if (upper.length >= 4 && upper === upper.toUpperCase()) return true;
        }
        return false;
    }

    _isTableRow(line) {
        // Tab-separated with 2+ tabs, or pipe-separated with 2+ pipes
        const tabCount = (line.match(/\t/g) || []).length;
        const pipeCount = (line.match(/\|/g) || []).length;
        return tabCount >= 2 || pipeCount >= 2;
    }

    _isListItem(line) {
        return /^(?:[-*+]|\d+[.)]\s|[a-z][.)]\s|[ivxlcdm]+[.)]\s)/i.test(line);
    }
}

module.exports = BlockSegmenterService;
```

- [ ] **Step 2: Verify the segmenter works**

```bash
cd backend && node -e "
const BlockSegmenterService = require('./src/modules/llm_validation/services/blockSegmenter.service');
const seg = new BlockSegmenterService();
const text = 'SECTION I - OVERVIEW\n\nThis is a paragraph about the system.\nIt has multiple lines.\n\nCC1.1 Logical Access Controls\n\n- Item one\n- Item two\n\nCol1\tCol2\tCol3\nVal1\tVal2\tVal3';
const blocks = seg.segment(text, { pageCount: 5 });
blocks.forEach(b => console.log(b.blockIndex, b.blockType, b.text.substring(0, 50), 'page:', b.pageHint));
"
```

Expected: Multiple blocks with types `heading`, `paragraph`, `list_item`, `table_row`

- [ ] **Step 3: Commit**

```bash
git add src/modules/llm_validation/services/blockSegmenter.service.js
git commit -m "feat: add block segmenter for per-block sanitization of SOC documents"
```

---

## Task 4: Local NER Detector Service (compromise + dictionaries)

**Files:**
- Create: `backend/src/modules/llm_validation/services/nerDetector.service.js`
- Modify: `backend/src/modules/llm_validation/utils/regexPatterns.js`

- [ ] **Step 1: Add PERSON_TITLE pattern to regexPatterns.js**

In `backend/src/modules/llm_validation/utils/regexPatterns.js`, add this after the `CC_CANDIDATE` getter (before the closing `};` of the patterns object):

```js
    // Person names preceded by a title: "CEO John Smith", "Dr. Jane Doe"
    get PERSON_TITLE() { return /\b(?:Dr|Mr|Mrs|Ms|Prof|Rev)\.?\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g; }
```

- [ ] **Step 2: Create the NER detector service**

```js
/**
 * =============================================================================
 * Local NER Detector Service (LLM Validation Module)
 * =============================================================================
 *
 * Detects PERSON, ORG, and PLACE entities using:
 *   1. compromise.js (JavaScript NLP library — runs in-process, no external API)
 *   2. SOC-specific dictionaries (auditor firms, cloud providers, signatory titles)
 *   3. Signatory context patterns (names near "Prepared by", "Signed by", etc.)
 *
 * This replaces the Gemini NER pass (Pass C). ZERO text is sent to any external
 * service. All detection happens locally in Node.js.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const nlp = require('compromise');
const {
    AUDITOR_FIRMS,
    SIGNATORY_TITLES,
    CLOUD_PROVIDERS,
    SIGNATORY_CONTEXT_PATTERNS
} = require('../utils/socDictionary');
const { patterns } = require('../utils/regexPatterns');

class NerDetectorService {
    constructor() {
        // Build lookup sets for fast matching (lowercased)
        this._auditorSet = new Set(AUDITOR_FIRMS.map(f => f.toLowerCase()));
        this._cloudSet = new Set(CLOUD_PROVIDERS.map(c => c.toLowerCase()));
        this._titleSet = new Set(SIGNATORY_TITLES.map(t => t.toLowerCase()));

        // Build sorted arrays for longest-first matching
        this._auditorList = [...AUDITOR_FIRMS].sort((a, b) => b.length - a.length);
        this._cloudList = [...CLOUD_PROVIDERS].sort((a, b) => b.length - a.length);
    }

    /**
     * Run all local NER detection on a text block.
     * @param {string} text - The text to analyze (already partially masked by deny-list + regex)
     * @returns {{ entities: Detection[] }}
     *   Detection = { entityType, value, start, end, confidence, source }
     */
    detect(text) {
        if (!text || text.length < 5) return { entities: [] };

        const entities = [];

        // Layer 1: compromise.js NER
        entities.push(...this._compromiseNer(text));

        // Layer 2: Dictionary matching (auditor firms, cloud providers)
        entities.push(...this._dictionaryMatch(text));

        // Layer 3: Signatory context patterns
        entities.push(...this._signatoryContextDetect(text));

        // Layer 4: Title-prefixed person names (regex)
        entities.push(...this._titlePrefixedNames(text));

        return { entities };
    }

    // =========================================================================
    // Layer 1: compromise.js NER
    // =========================================================================

    _compromiseNer(text) {
        const entities = [];
        const doc = nlp(text);

        // Extract people
        const people = doc.people().out('array');
        for (const name of people) {
            if (this._isPlaceholder(name)) continue;
            const idx = text.indexOf(name);
            if (idx === -1) continue;
            entities.push({
                entityType: 'PERSON',
                value: name,
                start: idx,
                end: idx + name.length,
                confidence: 0.80,
                source: 'compromise_ner'
            });
        }

        // Extract organizations
        const orgs = doc.organizations().out('array');
        for (const org of orgs) {
            if (this._isPlaceholder(org)) continue;
            const idx = text.indexOf(org);
            if (idx === -1) continue;
            entities.push({
                entityType: 'ORG',
                value: org,
                start: idx,
                end: idx + org.length,
                confidence: 0.75,
                source: 'compromise_ner'
            });
        }

        // Extract places (GPE/LOC)
        const places = doc.places().out('array');
        for (const place of places) {
            if (this._isPlaceholder(place)) continue;
            const idx = text.indexOf(place);
            if (idx === -1) continue;
            entities.push({
                entityType: 'LOCATION',
                value: place,
                start: idx,
                end: idx + place.length,
                confidence: 0.70,
                source: 'compromise_ner'
            });
        }

        return entities;
    }

    // =========================================================================
    // Layer 2: Dictionary matching
    // =========================================================================

    _dictionaryMatch(text) {
        const entities = [];

        // Auditor firms
        for (const firm of this._auditorList) {
            const escaped = firm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: 'AUDITOR',
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 0.95,
                    source: 'dictionary'
                });
            }
        }

        // Cloud providers
        for (const provider of this._cloudList) {
            const escaped = provider.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                if (this._isPlaceholder(match[0])) continue;
                entities.push({
                    entityType: 'ORG',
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

    // =========================================================================
    // Layer 3: Signatory context patterns
    // =========================================================================

    _signatoryContextDetect(text) {
        const entities = [];

        for (const pattern of SIGNATORY_CONTEXT_PATTERNS) {
            // Clone the regex to avoid stale lastIndex
            const re = new RegExp(pattern.source, pattern.flags);
            let match;
            while ((match = re.exec(text)) !== null) {
                const captured = (match[1] || '').trim();
                if (!captured || captured.length < 3 || captured.length > 80) continue;
                if (this._isPlaceholder(captured)) continue;

                // Validate it looks like a name or company (starts with uppercase)
                if (!/^[A-Z]/.test(captured)) continue;

                const idx = text.indexOf(captured, match.index);
                if (idx === -1) continue;

                entities.push({
                    entityType: 'PERSON',
                    value: captured,
                    start: idx,
                    end: idx + captured.length,
                    confidence: 0.85,
                    source: 'dictionary'
                });
            }
        }

        return entities;
    }

    // =========================================================================
    // Layer 4: Title-prefixed person names
    // =========================================================================

    _titlePrefixedNames(text) {
        const entities = [];
        const re = patterns.PERSON_TITLE;
        let match;

        while ((match = re.exec(text)) !== null) {
            const name = match[1];
            if (!name || this._isPlaceholder(name)) continue;
            const nameStart = text.indexOf(name, match.index);
            if (nameStart === -1) continue;

            entities.push({
                entityType: 'PERSON',
                value: name,
                start: nameStart,
                end: nameStart + name.length,
                confidence: 0.90,
                source: 'compromise_ner'
            });
        }

        return entities;
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    /** Check if a detected value is already a placeholder token like [VENDOR_NAME] */
    _isPlaceholder(value) {
        return /^\[[A-Z_]+(?:_\d+)?\]$/.test(value.trim());
    }
}

module.exports = NerDetectorService;
```

- [ ] **Step 3: Verify NER detector works**

```bash
cd backend && node -e "
const NerDetectorService = require('./src/modules/llm_validation/services/nerDetector.service');
const ner = new NerDetectorService();
const result = ner.detect('John Smith, CEO of Deloitte, reviewed the AWS infrastructure. Prepared by Jane Doe.');
console.log('Entities found:', result.entities.length);
result.entities.forEach(e => console.log(e.entityType, JSON.stringify(e.value), 'confidence:', e.confidence, 'source:', e.source));
"
```

Expected: Detections for John Smith (PERSON), Deloitte (AUDITOR), AWS (ORG), Jane Doe (PERSON)

- [ ] **Step 4: Commit**

```bash
git add src/modules/llm_validation/services/nerDetector.service.js src/modules/llm_validation/utils/regexPatterns.js
git commit -m "feat: add local NER detector using compromise.js + SOC dictionaries (no external API)"
```

---

## Task 5: Span Merging Utility

**Files:**
- Create: `backend/src/modules/llm_validation/utils/mergeSpans.js`

- [ ] **Step 1: Create the merge utility**

```js
/**
 * =============================================================================
 * Span Merging Utility (LLM Validation Module)
 * =============================================================================
 *
 * When multiple detectors (deny-list, regex, dictionary, NER) find overlapping
 * text spans, this utility resolves conflicts.
 *
 * Priority order (highest → lowest):
 *   1. deny_list       (known vendor info — always correct)
 *   2. regex            (deterministic PII patterns — high precision)
 *   3. dictionary       (curated SOC dictionaries — high precision)
 *   4. compromise_ner   (ML-based NER — lower precision)
 *   5. verification_sweep (catch-all re-check)
 *
 * For overlapping spans of equal priority, the longer span wins.
 */

const SOURCE_PRIORITY = {
    'deny_list': 1,
    'regex': 2,
    'dictionary': 3,
    'compromise_ner': 4,
    'verification_sweep': 5
};

/**
 * Merge overlapping detections, keeping the higher-priority or longer one.
 *
 * @param {Detection[]} detections - Array of { entityType, value, start, end, confidence, source }
 * @returns {Detection[]} - De-duplicated, non-overlapping detections sorted by start offset
 */
function mergeSpans(detections) {
    if (!detections || detections.length === 0) return [];

    // Sort by start offset, then by priority (lower number = higher priority)
    const sorted = [...detections].sort((a, b) => {
        if (a.start !== b.start) return a.start - b.start;
        const priA = SOURCE_PRIORITY[a.source] || 99;
        const priB = SOURCE_PRIORITY[b.source] || 99;
        if (priA !== priB) return priA - priB;
        // Same priority: longer span wins
        return (b.end - b.start) - (a.end - a.start);
    });

    const merged = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
        const current = sorted[i];
        const last = merged[merged.length - 1];

        // No overlap — keep both
        if (current.start >= last.end) {
            merged.push(current);
            continue;
        }

        // Overlap: compare priority
        const lastPri = SOURCE_PRIORITY[last.source] || 99;
        const currPri = SOURCE_PRIORITY[current.source] || 99;

        if (currPri < lastPri) {
            // Current has higher priority — replace last
            merged[merged.length - 1] = current;
        } else if (currPri === lastPri && (current.end - current.start) > (last.end - last.start)) {
            // Same priority, current is longer — replace last
            merged[merged.length - 1] = current;
        }
        // else: keep last (it has higher or equal priority and is at least as long)
    }

    return merged;
}

module.exports = { mergeSpans, SOURCE_PRIORITY };
```

- [ ] **Step 2: Verify merging works**

```bash
cd backend && node -e "
const { mergeSpans } = require('./src/modules/llm_validation/utils/mergeSpans');
const detections = [
    { entityType: 'PERSON', value: 'John', start: 0, end: 4, confidence: 0.8, source: 'compromise_ner' },
    { entityType: 'PERSON', value: 'John Smith', start: 0, end: 10, confidence: 0.95, source: 'dictionary' },
    { entityType: 'EMAIL', value: 'john@test.com', start: 50, end: 63, confidence: 0.99, source: 'regex' },
    { entityType: 'ORG', value: 'Test Corp', start: 55, end: 64, confidence: 0.7, source: 'compromise_ner' }
];
const result = mergeSpans(detections);
result.forEach(d => console.log(d.source, d.entityType, JSON.stringify(d.value), d.start + '-' + d.end));
"
```

Expected: `John Smith` kept (dictionary > compromise_ner), `john@test.com` kept (regex > compromise_ner for overlap), `Test Corp` dropped (overlaps with regex email)

- [ ] **Step 3: Commit**

```bash
git add src/modules/llm_validation/utils/mergeSpans.js
git commit -m "feat: add span merging utility to resolve overlapping entity detections"
```

---

## Task 6: Detection Model (MongoDB)

**Files:**
- Create: `backend/src/modules/llm_validation/models/Detection.js`
- Modify: `backend/src/modules/llm_validation/models/SanitizedDocument.js`

- [ ] **Step 1: Create the Detection model**

```js
/**
 * =============================================================================
 * Detection Model (LLM Validation Module)
 * =============================================================================
 *
 * Stores individual entity detections with offsets, confidence, and source.
 * Enables auditing of what was masked and why.
 *
 * Factory function to register on a specific Tenant Connection.
 */

const mongoose = require('mongoose');

const DetectionSchema = new mongoose.Schema({
    sanitizedDocumentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SanitizedDocument',
        required: true,
        index: true
    },
    blockIndex: { type: Number, default: null },
    entityType: {
        type: String,
        required: true
        // VENDOR_NAME, PERSON, EMAIL, PHONE, SSN, CREDIT_CARD, IP, URL,
        // DOMAIN, ORG, ADDRESS, AUDITOR, LOCATION, REPORT_SUBJECT, DATE
    },
    detectedText: { type: String, required: true },
    tokenValue: { type: String, required: true },  // e.g. [PERSON_1]
    startIndex: { type: Number, default: null },
    endIndex: { type: Number, default: null },
    confidence: { type: Number, default: 1.0, min: 0, max: 1 },
    detectorSource: {
        type: String,
        enum: ['deny_list', 'regex', 'dictionary', 'compromise_ner', 'verification_sweep'],
        required: true
    },
    status: {
        type: String,
        enum: ['active', 'false_positive'],
        default: 'active'
    }
}, { timestamps: true });

DetectionSchema.index({ sanitizedDocumentId: 1, entityType: 1 });

module.exports = (db) => db.models.Detection || db.model('Detection', DetectionSchema);
```

- [ ] **Step 2: Update SanitizedDocument source enum**

In `backend/src/modules/llm_validation/models/SanitizedDocument.js`, update the `source` field enum in `MaskingEntrySchema` from:

```js
    source: {
        type: String,
        enum: ['deny_list', 'regex', 'gemini_ner', 'verification_sweep'],
        required: true
    },
```

to:

```js
    source: {
        type: String,
        enum: ['deny_list', 'regex', 'gemini_ner', 'compromise_ner', 'dictionary', 'verification_sweep'],
        required: true
    },
```

- [ ] **Step 3: Verify model loads**

```bash
cd backend && node -e "
const mongoose = require('mongoose');
const conn = mongoose.createConnection('mongodb://localhost:27017/test_detection_model');
const Detection = require('./src/modules/llm_validation/models/Detection')(conn);
console.log('Detection model:', Detection.modelName);
console.log('Schema paths:', Object.keys(Detection.schema.paths).join(', '));
conn.close();
"
```

Expected: Model name `Detection`, schema paths listing all fields

- [ ] **Step 4: Commit**

```bash
git add src/modules/llm_validation/models/Detection.js src/modules/llm_validation/models/SanitizedDocument.js
git commit -m "feat: add Detection model for per-entity audit trail, update SanitizedDocument source enum"
```

---

## Task 7: z.ai Provider

**Files:**
- Create: `backend/src/modules/llm_validation/services/providers/zai.provider.js`
- Modify: `backend/src/modules/llm_validation/services/llmProvider.service.js`
- Modify: `backend/.env.example`

- [ ] **Step 1: Create the z.ai provider**

```js
/**
 * =============================================================================
 * z.ai Provider (LLM Validation Module)
 * =============================================================================
 *
 * z.ai (Zhipu AI / GLM models) implementation via OpenAI-compatible SDK.
 * Used ONLY for validation (analyze). NER is handled locally — no text
 * is sent to z.ai during sanitization.
 *
 * Supports:
 *   - Structured JSON output via response_format
 *   - Verbatim-quote hallucination guard with fuzzy matching
 *   - Retry with exponential backoff for 429/503
 *   - Per-call timeout
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { OpenAI } = require('openai');
const { buildValidationPrompt } = require('../../utils/promptBuilder');
const { countTokens } = require('../../utils/tokenCounter');

class ZaiProvider {
    constructor(options = {}) {
        this.apiKey = options.apiKey || process.env.ZAI_API_KEY;
        this.modelName = options.model || process.env.ZAI_MODEL || 'glm-4.7-flash';
        this.temperature = options.temperature ?? Number(process.env.ZAI_TEMPERATURE ?? 0.2);
        this.maxOutputTokens = options.maxOutputTokens || Number(process.env.ZAI_MAX_OUTPUT_TOKENS || 2048);
        this.timeoutMs = options.timeoutMs || Number(process.env.LLM_VALIDATION_LLM_CALL_TIMEOUT_MS || 30000);

        this._client = options.client || (this.apiKey
            ? new OpenAI({
                apiKey: this.apiKey,
                baseURL: 'https://api.z.ai/api/paas/v4/'
            })
            : null);
    }

    getName() { return this.modelName; }

    getPricing() {
        // GLM-4.7-Flash pricing (free tier / paid)
        // Adjust if using a different model
        const pricingMap = {
            'glm-4.7-flash': { inputPerM: 0.06, outputPerM: 0.06 },
            'glm-4.7': { inputPerM: 0.60, outputPerM: 0.60 },
            'glm-5': { inputPerM: 1.00, outputPerM: 1.00 },
            'glm-5-turbo': { inputPerM: 0.50, outputPerM: 0.50 }
        };
        return pricingMap[this.modelName] || { inputPerM: 0.10, outputPerM: 0.10 };
    }

    // =========================================================================
    // analyze() — single-question validation
    // =========================================================================

    async analyze({ question, vendorAnswer, chunks, assessmentId, sanitizedText }) {
        if (!this._client) throw new Error('z.ai client not initialized — check ZAI_API_KEY');

        const { systemPrompt, userPrompt, responseSchema } = buildValidationPrompt({
            question, vendorAnswer, chunks, assessmentId
        });

        const result = await this._callWithRetry(async () => {
            const response = await this._client.chat.completions.create({
                model: this.modelName,
                temperature: this.temperature,
                max_tokens: this.maxOutputTokens,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: systemPrompt + '\n\nRespond with a JSON object matching this schema:\n' + JSON.stringify(responseSchema, null, 2) },
                    { role: 'user', content: userPrompt }
                ]
            });
            return response;
        });

        // Extract token usage
        const usage = result.usage || {};
        const inputTokens = usage.prompt_tokens || countTokens(userPrompt);
        const outputTokens = usage.completion_tokens || 0;

        // Parse the JSON response
        const text = result.choices?.[0]?.message?.content;
        if (!text) {
            return { finding: null, inputTokens, outputTokens, error: 'empty_response' };
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { finding: null, inputTokens, outputTokens, error: 'json_parse_failed' };
        }

        // Hallucination guard: verify evidence_quote exists in sanitized text
        if (parsed.relevance === 'relevant' && parsed.severity !== 'None' && parsed.evidence_quote) {
            if (!this._verifyQuote(parsed.evidence_quote, sanitizedText)) {
                return {
                    finding: null,
                    inputTokens,
                    outputTokens,
                    hallucinated: true,
                    error: 'hallucinated_quote'
                };
            }
        }

        // Map to internal shape
        const finding = (parsed.relevance === 'not_found' || parsed.severity === 'None' || parsed.finding_type === 'none')
            ? null
            : {
                findingType: parsed.finding_type,
                severity: parsed.severity,
                description: parsed.description,
                evidenceQuote: parsed.evidence_quote || null,
                controlsMapped: parsed.controls_mapped || [],
                confidence: parsed.confidence || null
            };

        return { finding, inputTokens, outputTokens };
    }

    // =========================================================================
    // Retry with backoff
    // =========================================================================

    async _callWithRetry(fn, maxAttempts = 3) {
        const delays = [1000, 3000, 9000];
        let lastError;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                return await Promise.race([
                    fn(),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('LLM call timeout')), this.timeoutMs)
                    )
                ]);
            } catch (err) {
                lastError = err;
                const status = err.status || err.httpStatusCode || 0;
                const isRetryable = status === 429 || status === 503 ||
                    err.message?.includes('timeout') ||
                    err.message?.includes('ECONNRESET') ||
                    err.message?.includes('fetch failed');

                if (!isRetryable || attempt === maxAttempts - 1) throw err;

                await new Promise(resolve => setTimeout(resolve, delays[attempt]));
            }
        }
        throw lastError;
    }

    // =========================================================================
    // Hallucination guard (same as Gemini provider — fuzzy matching)
    // =========================================================================

    _verifyQuote(quote, sourceText) {
        if (!quote || !sourceText) return false;
        const normalizedSource = sourceText.replace(/\s+/g, ' ').toLowerCase();
        const normalizedQuote = quote.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!normalizedQuote || normalizedQuote.length < 10) return false;

        // Exact match first
        if (normalizedSource.includes(normalizedQuote)) return true;

        // Fuzzy match: 80% of quote words (length > 2) must appear in source
        const quoteWords = normalizedQuote.split(' ').filter(w => w.length > 2);
        if (quoteWords.length < 3) return false;

        const threshold = Math.ceil(quoteWords.length * 0.8);
        let matched = 0;
        for (const word of quoteWords) {
            if (normalizedSource.includes(word)) matched++;
        }
        return matched >= threshold;
    }
}

module.exports = ZaiProvider;
```

- [ ] **Step 2: Update llmProvider.service.js**

Replace the full content of `backend/src/modules/llm_validation/services/llmProvider.service.js` with:

```js
/**
 * =============================================================================
 * LLM Provider Factory (LLM Validation Module)
 * =============================================================================
 *
 * Env-driven provider selection. Default: z.ai.
 * Gemini kept as fallback option.
 */

const ZaiProvider = require('./providers/zai.provider');
const GeminiProvider = require('./providers/gemini.provider');

function getLLMProvider(options = {}) {
    const providerName = options.provider || process.env.LLM_VALIDATION_PROVIDER || 'zai';

    switch (providerName) {
        case 'zai':
            return new ZaiProvider(options);
        case 'gemini':
            return new GeminiProvider(options);
        default:
            throw new Error(`Unsupported LLM provider: ${providerName}. Supported: zai, gemini`);
    }
}

module.exports = { getLLMProvider };
```

- [ ] **Step 3: Update .env.example**

Add z.ai vars and comment out Gemini vars. After the `LLM_VALIDATION_PROVIDER` line, replace the Gemini section:

```env
LLM_VALIDATION_PROVIDER=zai

# z.ai (default)
ZAI_API_KEY=
ZAI_MODEL=glm-4.7-flash
ZAI_TEMPERATURE=0.2
ZAI_MAX_OUTPUT_TOKENS=2048

# Gemini (legacy — uncomment to use, set LLM_VALIDATION_PROVIDER=gemini)
# GEMINI_API_KEY=
# GEMINI_MODEL=gemini-2.5-flash
# GEMINI_NER_MODEL=gemini-2.5-flash
# GEMINI_TEMPERATURE=0.2
# GEMINI_MAX_OUTPUT_TOKENS=2048
```

- [ ] **Step 4: Verify z.ai provider instantiates**

```bash
cd backend && node -e "
const ZaiProvider = require('./src/modules/llm_validation/services/providers/zai.provider');
const p = new ZaiProvider({ apiKey: 'test-key' });
console.log('Name:', p.getName());
console.log('Pricing:', JSON.stringify(p.getPricing()));
console.log('Client exists:', !!p._client);
"
```

Expected: Name: `glm-4.7-flash`, Pricing with inputPerM/outputPerM, Client exists: true

- [ ] **Step 5: Verify provider factory returns z.ai by default**

```bash
cd backend && node -e "
process.env.ZAI_API_KEY = 'test-key';
process.env.LLM_VALIDATION_PROVIDER = 'zai';
const { getLLMProvider } = require('./src/modules/llm_validation/services/llmProvider.service');
const p = getLLMProvider();
console.log('Provider:', p.getName());
"
```

Expected: `Provider: glm-4.7-flash`

- [ ] **Step 6: Commit**

```bash
git add src/modules/llm_validation/services/providers/zai.provider.js src/modules/llm_validation/services/llmProvider.service.js
git commit -m "feat: add z.ai provider (GLM models) as default LLM, keep Gemini as fallback"
```

---

## Task 8: Refactor Sanitization Pipeline — Wire Everything Together

This is the integration task. It refactors `sanitization.service.js` to use blocks, local NER, span merging, and detection records. It also updates `validationEngine.service.js` to use the new pipeline and z.ai provider.

**Files:**
- Modify: `backend/src/modules/llm_validation/services/sanitization.service.js`
- Modify: `backend/src/modules/llm_validation/services/validationEngine.service.js`

- [ ] **Step 1: Refactor sanitization.service.js**

Replace the full content of `backend/src/modules/llm_validation/services/sanitization.service.js` with:

```js
/**
 * =============================================================================
 * Sanitization Service (LLM Validation Module)
 * =============================================================================
 *
 * 5-pass PII/PHI sanitization pipeline with block-level processing:
 *   Pass A — Known deny-list masking (vendor name, contacts, aliases, report subjects)
 *   Pass B — Regex PII masking (email, phone, SSN, CC, IP, URL, domain, address)
 *   Pass C — Local NER detection (compromise.js + SOC dictionaries — NO external API)
 *   Pass D — Span merging + unified masking of all detections from A/B/C
 *   Pass E — Verification sweep + confidence scoring on reassembled text
 *
 * SECURITY: Zero text is sent to any external LLM during sanitization.
 * All detection happens locally in Node.js.
 *
 * NOTE: Currently designed for SOC reports. In future, this will support
 * uploading any document type (ISO 27001, PCI DSS, custom policies, etc.)
 */

const { patterns, luhnCheck } = require('../utils/regexPatterns');
const { mergeSpans } = require('../utils/mergeSpans');
const NerDetectorService = require('./nerDetector.service');
const BlockSegmenterService = require('./blockSegmenter.service');

class SanitizationService {
    /**
     * @param {object} config - Override config values
     */
    constructor(config = {}) {
        this.config = {
            minConfidenceAutoApprove: Number(process.env.LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE) || 0.9,
            ...config
        };
        this.nerDetector = new NerDetectorService();
        this.segmenter = new BlockSegmenterService();
    }

    // =========================================================================
    // Orchestrator
    // =========================================================================

    /**
     * Run the full sanitization pipeline.
     * @param {string} text - Raw extracted text
     * @param {object} vendor - Vendor document (name, contactName, contactEmail, website, aliases)
     * @param {object} options - { pageCount }
     * @returns {{ text, metadata, statistics, detections }}
     */
    async sanitize(text, vendor, options = {}) {
        // Pre-clean: fix common PDF encoding artifacts (mojibake)
        const cleanedText = this._cleanPdfText(text);

        // Auto-extract report subject company from document header
        const reportSubjects = this._extractReportSubject(cleanedText);
        if (reportSubjects.length > 0) {
            console.log(`[Sanitization] Auto-detected report subject(s): ${reportSubjects.map(s => s.value).join(', ')}`);
        }

        // Segment into blocks
        const blocks = this.segmenter.segment(cleanedText, options);

        // If segmentation produced no blocks (very short text), treat entire text as one block
        if (blocks.length === 0) {
            blocks.push({
                blockIndex: 0,
                blockType: 'paragraph',
                text: cleanedText,
                startOffset: 0,
                endOffset: cleanedText.length,
                sectionLabel: '',
                pageHint: 1
            });
        }

        const allDetections = []; // Detection records for DB
        const allMetadata = [];   // Masking entries for SanitizedDocument

        // Build deny-list terms once (shared across blocks)
        const denyTerms = this._buildDenyList(vendor, reportSubjects);

        // Process each block through Passes A, B, C
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const blockDetections = [];

            // Pass A — deny-list
            const denyDetections = this._passA_denyList(block.text, denyTerms);
            blockDetections.push(...denyDetections);

            // Pass B — regex PII
            const regexDetections = this._passB_regex(block.text);
            blockDetections.push(...regexDetections);

            // Pass C — local NER (compromise + dictionaries)
            const nerResult = this.nerDetector.detect(block.text);
            blockDetections.push(...nerResult.entities);

            // Pass D — merge overlapping spans
            const merged = mergeSpans(blockDetections);

            // Apply masking to block text (replace from end to preserve offsets)
            const counters = {};
            const sortedDesc = [...merged].sort((a, b) => b.start - a.start);

            for (const det of sortedDesc) {
                const typeKey = det.entityType;
                counters[typeKey] = (counters[typeKey] || 0) + 1;
                const placeholder = `[${typeKey}_${counters[typeKey]}]`;

                // Replace in block text
                block.text = block.text.substring(0, det.start) + placeholder + block.text.substring(det.end);

                // Record detection
                allDetections.push({
                    blockIndex: block.blockIndex,
                    entityType: det.entityType,
                    detectedText: det.value,
                    tokenValue: placeholder,
                    startIndex: det.start,
                    endIndex: det.end,
                    confidence: det.confidence,
                    detectorSource: det.source
                });

                allMetadata.push({
                    type: det.entityType,
                    placeholder,
                    source: det.source,
                    positions: [block.startOffset + det.start]
                });
            }
        }

        // Reassemble blocks into full sanitized text
        const sanitizedText = this.segmenter.reassemble(blocks);

        // Pass E — verification sweep on full reassembled text
        const e = this._passE_verify(sanitizedText, vendor);
        if (e.metadata) allMetadata.push(...e.metadata);

        // Add any verification sweep detections
        if (e.extraDetections) {
            allDetections.push(...e.extraDetections);
        }

        return {
            text: e.text,
            metadata: allMetadata,
            detections: allDetections,
            statistics: {
                totalEntities: allMetadata.length,
                byType: this._countByType(allMetadata),
                confidenceScore: e.confidence,
                warnings: e.warnings
            }
        };
    }

    // =========================================================================
    // Pass A — Known deny-list detection (returns detections, does NOT mutate text)
    // =========================================================================

    _passA_denyList(text, terms) {
        const detections = [];

        for (const { value, type } of terms) {
            if (!value || value.length < 2) continue;
            const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            let match;
            while ((match = re.exec(text)) !== null) {
                detections.push({
                    entityType: type,
                    value: match[0],
                    start: match.index,
                    end: match.index + match[0].length,
                    confidence: 1.0,
                    source: 'deny_list'
                });
            }
        }
        return detections;
    }

    _buildDenyList(vendor, reportSubjects = []) {
        const terms = [];
        if (vendor.name) {
            terms.push({ value: vendor.name, type: 'VENDOR_NAME' });
            const words = vendor.name.split(/\s+/).filter(w => w.length > 1);
            if (words.length >= 2) {
                const acronym = words.map(w => w[0]).join('').toUpperCase();
                if (acronym.length >= 2) {
                    terms.push({ value: acronym, type: 'VENDOR_NAME' });
                }
            }
        }
        if (Array.isArray(vendor.aliases)) {
            for (const alias of vendor.aliases) {
                if (alias) terms.push({ value: alias, type: 'VENDOR_NAME' });
            }
        }

        // Auto-extracted report subject company names
        for (const subject of reportSubjects) {
            terms.push(subject);
        }

        if (vendor.contactName) {
            terms.push({ value: vendor.contactName, type: 'PERSON' });
        }
        if (vendor.contactEmail) {
            terms.push({ value: vendor.contactEmail, type: 'EMAIL' });
            const domain = vendor.contactEmail.split('@')[1];
            if (domain) terms.push({ value: domain, type: 'DOMAIN' });
        }
        if (vendor.website) {
            try {
                const host = new URL(vendor.website).hostname.replace(/^www\./, '');
                terms.push({ value: host, type: 'DOMAIN' });
            } catch { /* ignore invalid URL */ }
        }
        // Sort longest-first to prevent sub-string masking collisions
        return terms.sort((a, b) => (b.value || '').length - (a.value || '').length);
    }

    // =========================================================================
    // Pass B — Regex PII detection (returns detections, does NOT mutate text)
    // =========================================================================

    _passB_regex(text) {
        const detections = [];

        const patternList = [
            { type: 'EMAIL',       re: patterns.EMAIL },
            { type: 'PHONE',       re: patterns.PHONE },
            { type: 'SSN',         re: patterns.SSN },
            { type: 'IP',          re: patterns.IPV4 },
            { type: 'IP',          re: patterns.IPV6 },
            { type: 'URL',         re: patterns.URL },
            { type: 'DOMAIN',      re: patterns.DOMAIN },
            { type: 'ADDRESS',     re: patterns.CITY_STATE_ZIP },
            { type: 'ADDRESS',     re: patterns.STREET },
            { type: 'ADDRESS',     re: patterns.ZIP },
            { type: 'CREDIT_CARD', re: patterns.CC_CANDIDATE, validate: luhnCheck }
        ];

        for (const { type, re, validate } of patternList) {
            let m;
            while ((m = re.exec(text)) !== null) {
                const raw = m[0];
                if (validate && !validate(raw)) continue;
                detections.push({
                    entityType: type,
                    value: raw,
                    start: m.index,
                    end: m.index + raw.length,
                    confidence: 0.99,
                    source: 'regex'
                });
            }
        }
        return detections;
    }

    // =========================================================================
    // Pass E — Verification sweep + confidence scoring
    // =========================================================================

    _passE_verify(text, vendor) {
        let out = text;
        const warnings = [];
        const metadata = [];
        const extraDetections = [];
        let leakCounts = { email: 0, phone: 0, pii: 0, vendorName: 0, contactName: 0, vendorDomain: 0 };

        // Re-run regex checks for leftover leaks
        const emailLeaks = (out.match(patterns.EMAIL) || []).filter(e => !e.startsWith('['));
        if (emailLeaks.length > 0) {
            leakCounts.email += emailLeaks.length;
            leakCounts.pii += emailLeaks.length;
            for (const leak of emailLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_EMAIL]');
                metadata.push({ type: 'EMAIL', placeholder: '[LEAKED_EMAIL]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'EMAIL', detectedText: leak, tokenValue: '[LEAKED_EMAIL]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
            }
            warnings.push(`Verification sweep caught ${emailLeaks.length} leaked email(s)`);
        }

        const phoneLeaks = (out.match(patterns.PHONE) || []).filter(p => !p.startsWith('['));
        if (phoneLeaks.length > 0) {
            leakCounts.phone += phoneLeaks.length;
            leakCounts.pii += phoneLeaks.length;
            for (const leak of phoneLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '[LEAKED_PHONE]');
                metadata.push({ type: 'PHONE', placeholder: '[LEAKED_PHONE]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'PHONE', detectedText: leak, tokenValue: '[LEAKED_PHONE]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
            }
            warnings.push(`Verification sweep caught ${phoneLeaks.length} leaked phone(s)`);
        }

        // Address leaks
        const addressLeaks = (out.match(patterns.CITY_STATE_ZIP) || []).filter(a => !a.startsWith('['));
        if (addressLeaks.length > 0) {
            leakCounts.pii += addressLeaks.length;
            for (const leak of addressLeaks) {
                out = out.replace(new RegExp(leak.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[LEAKED_ADDRESS]');
                metadata.push({ type: 'ADDRESS', placeholder: '[LEAKED_ADDRESS]', source: 'verification_sweep', positions: [] });
                extraDetections.push({ blockIndex: null, entityType: 'ADDRESS', detectedText: leak, tokenValue: '[LEAKED_ADDRESS]', startIndex: null, endIndex: null, confidence: 0.95, detectorSource: 'verification_sweep' });
            }
            warnings.push(`Verification sweep caught ${addressLeaks.length} leaked address(es)`);
        }

        // Vendor-name check
        if (vendor.name && vendor.name.length >= 3) {
            const escaped = vendor.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.vendorName += matches.length;
                out = out.replace(re, '[VENDOR_NAME]');
                metadata.push({ type: 'VENDOR_NAME', placeholder: '[VENDOR_NAME]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} vendor name leak(s)`);
            }
        }

        // Contact-name check
        if (vendor.contactName && vendor.contactName.length >= 3) {
            const escaped = vendor.contactName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.contactName += matches.length;
                out = out.replace(re, '[CONTACT]');
                metadata.push({ type: 'PERSON', placeholder: '[CONTACT]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} contact name leak(s)`);
            }
        }

        // Vendor domain check
        const domains = this._extractDomains(vendor);
        for (const domain of domains) {
            if (domain.length < 4) continue;
            const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'gi');
            const matches = out.match(re) || [];
            if (matches.length > 0) {
                leakCounts.vendorDomain += matches.length;
                leakCounts.pii += matches.length;
                out = out.replace(re, '[VENDOR_DOMAIN]');
                metadata.push({ type: 'DOMAIN', placeholder: '[VENDOR_DOMAIN]', source: 'verification_sweep', positions: [] });
                warnings.push(`Verification sweep caught ${matches.length} vendor domain leak(s)`);
            }
        }

        // Confidence math
        let confidence = 1.0;
        confidence -= leakCounts.pii * 0.10;
        confidence -= leakCounts.vendorName * 0.15;
        confidence -= leakCounts.contactName * 0.05;
        if (leakCounts.vendorName > 0) confidence = Math.min(confidence, 0.85);
        if (leakCounts.pii >= 3) confidence = Math.min(confidence, 0.70);
        confidence = Math.max(0, Math.min(1, confidence));

        return { text: out, confidence, warnings, metadata: metadata.length > 0 ? metadata : null, extraDetections, leakCounts };
    }

    _extractDomains(vendor) {
        const domains = [];
        if (vendor.contactEmail) {
            const d = vendor.contactEmail.split('@')[1];
            if (d) domains.push(d);
        }
        if (vendor.website) {
            try { domains.push(new URL(vendor.website).hostname.replace(/^www\./, '')); } catch { /* skip */ }
        }
        return [...new Set(domains)];
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    _countByType(metadata) {
        const counts = {};
        for (const m of metadata) {
            counts[m.type] = (counts[m.type] || 0) + 1;
        }
        return counts;
    }

    /**
     * Fix common PDF-to-text encoding artifacts (mojibake).
     */
    _cleanPdfText(text) {
        let out = text;
        const replacements = [
            [/\u00e2\u0080\u0099/g, "'"],
            [/\u00e2\u0080\u009c/g, '"'],
            [/\u00e2\u0080\u009d/g, '"'],
            [/\u00e2\u0080\u0098/g, "'"],
            [/\u00e2\u0080\u0093/g, '–'],
            [/\u00e2\u0080\u0094/g, '—'],
            [/\u00e2\u0080\u00a2/g, '•'],
            [/\u00e2\u0080\u00a6/g, '…'],
            [/\u00c2\u00a0/g, ' '],
            [/\u00c3\u00a9/g, 'é'],
            [/\u00c3\u00a8/g, 'è'],
            [/\ufffd\?T/g, "'"],
            [/\ufffd/g, "'"],
            [/[•·]/g, '•'],
        ];
        for (const [pattern, replacement] of replacements) {
            out = out.replace(pattern, replacement);
        }
        out = out.replace(/[ \t]+/g, ' ');
        out = out.replace(/\n{3,}/g, '\n\n');
        return out.trim();
    }

    /**
     * Scan the first portion of the document for SOC report subject patterns.
     */
    _extractReportSubject(text) {
        const header = text.substring(0, 3000);
        const subjects = new Set();

        const p1 = /Report\s+on\s+the\s+(.+?)\s+System/gi;
        let m;
        while ((m = p1.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p2 = /management\s+of\s+([A-Z][A-Za-z\s]+(?:,\s*Inc\.?|,\s*LLC\.?|,\s*Corp\.?|,\s*Ltd\.?)?)/gi;
        while ((m = p2.exec(header)) !== null) {
            let name = m[1].trim().replace(/,?\s*$/, '');
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p3 = /Controls?\s+Over\s+the\s+(.+?)\s+System/gi;
        while ((m = p3.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const p4 = /SOC\s*[123]\s*(?:Type\s*(?:I|II|1|2))?\s*Report\s+(?:for|on)\s+(.+?)(?:\s*-|\s*\n|\s*For\s+the)/gi;
        while ((m = p4.exec(header)) !== null) {
            const name = m[1].trim();
            if (name.length >= 3 && name.length <= 80) subjects.add(name);
        }

        const result = [];
        for (const subjectName of subjects) {
            const variations = this._buildOrgVariations(subjectName);
            for (const v of variations) {
                if (v.length >= 2) {
                    result.push({ value: v, type: 'REPORT_SUBJECT' });
                }
            }
        }
        return result;
    }

    /**
     * Build org-name variations for fuzzy matching.
     */
    _buildOrgVariations(orgName) {
        if (!orgName || orgName.length < 2) return [orgName];
        const trimmed = orgName.trim();
        const variations = new Set();
        variations.add(trimmed);

        const suffixes = [
            ', Inc.', ', Inc', ', LLC', ', LLC.', ', Corp.', ', Corp',
            ', Ltd.', ', Ltd', ', L.P.', ' Inc.', ' Inc', ' LLC', ' Corp.'
        ];

        let baseName = trimmed;
        for (const suffix of suffixes) {
            if (trimmed.toLowerCase().endsWith(suffix.toLowerCase())) {
                baseName = trimmed.substring(0, trimmed.length - suffix.length).trim();
                break;
            }
        }
        variations.add(baseName);
        variations.add(`${baseName}, Inc.`);
        variations.add(`${baseName}, Inc`);
        variations.add(`${baseName} Inc.`);
        variations.add(`${baseName} System`);

        const words = baseName.split(/\s+/).filter(w => w.length > 0 && /^[A-Z]/.test(w));
        if (words.length >= 2) {
            const acronym = words.map(w => w[0]).join('').toUpperCase();
            if (acronym.length >= 2 && acronym.length <= 6) {
                variations.add(acronym);
            }
        }

        return Array.from(variations).sort((a, b) => b.length - a.length);
    }
}

module.exports = SanitizationService;
```

- [ ] **Step 2: Refactor validationEngine.service.js — update sanitization call**

In `backend/src/modules/llm_validation/services/validationEngine.service.js`, make three changes:

**Change 1:** Update the constructor — remove the LLM provider dependency from sanitization. Replace:

```js
        this.parser = new DocumentParserService();
        this.provider = null; // initialized lazily on first use
```

with:

```js
        this.parser = new DocumentParserService();
        this.provider = null; // initialized lazily on first use

        this.Detection = db.models.Detection || require('../models/Detection')(db);
```

**Change 2:** In the `uploadAndSanitize` method, replace the sanitization block. Find this code:

```js
            // Sanitize
            let provider = null;
            try { provider = this._getProvider(); } catch { /* NER pass will be skipped */ }
            const sanitizer = new SanitizationService(provider);
            const sanitized = await sanitizer.sanitize(parsed.text, vendor);
```

Replace with:

```js
            // Sanitize (fully local — no LLM calls, no external API)
            const sanitizer = new SanitizationService();
            const sanitized = await sanitizer.sanitize(parsed.text, vendor, { pageCount: parsed.pageCount });
```

**Change 3:** After the `SanitizedDocument.create()` call in `uploadAndSanitize`, add detection record storage. Find:

```js
            // Update job
            job.sanitizedDocumentId = sanitizedDoc._id;
```

Insert before that line:

```js
            // Store individual detection records for audit trail
            if (sanitized.detections && sanitized.detections.length > 0) {
                const detectionDocs = sanitized.detections.map(d => ({
                    sanitizedDocumentId: sanitizedDoc._id,
                    ...d
                }));
                await this.Detection.insertMany(detectionDocs).catch(err => {
                    console.warn('[ValidationEngine] Detection record insert failed (non-fatal):', err.message);
                });
            }

```

- [ ] **Step 3: Update the SanitizationService import in validationEngine.service.js**

The import is already correct (`require('./sanitization.service')`), but verify the constructor call no longer passes a provider. The SanitizationService constructor signature changed from `constructor(llmProvider, config)` to `constructor(config)`.

- [ ] **Step 4: Verify the full pipeline compiles**

```bash
cd backend && node -e "
// Test that all modules load without errors
const SanitizationService = require('./src/modules/llm_validation/services/sanitization.service');
const BlockSegmenterService = require('./src/modules/llm_validation/services/blockSegmenter.service');
const NerDetectorService = require('./src/modules/llm_validation/services/nerDetector.service');
const { mergeSpans } = require('./src/modules/llm_validation/utils/mergeSpans');
const ZaiProvider = require('./src/modules/llm_validation/services/providers/zai.provider');
const { getLLMProvider } = require('./src/modules/llm_validation/services/llmProvider.service');

console.log('All modules loaded successfully');

// Quick smoke test on sanitization
const s = new SanitizationService();
s.sanitize(
    'John Smith from Deloitte reviewed the Amazon Web Services System. Contact: john@aws.com, Phone: 555-123-4567. Address: Seattle, WA 98109.',
    { name: 'Amazon Web Services', contactName: 'John Smith', contactEmail: 'john@aws.com', website: 'https://aws.amazon.com', aliases: ['AWS'] }
).then(result => {
    console.log('Sanitized text preview:', result.text.substring(0, 200));
    console.log('Total entities masked:', result.statistics.totalEntities);
    console.log('By type:', JSON.stringify(result.statistics.byType));
    console.log('Confidence:', result.statistics.confidenceScore);
    console.log('Detection records:', result.detections.length);
});
"
```

Expected: All modules load, entities masked (VENDOR_NAME, PERSON, EMAIL, PHONE, ADDRESS, AUDITOR, ORG), confidence score close to 1.0

- [ ] **Step 5: Commit**

```bash
git add src/modules/llm_validation/services/sanitization.service.js src/modules/llm_validation/services/validationEngine.service.js
git commit -m "feat: refactor sanitization to use block segmentation, local NER, span merging — zero external API calls during masking"
```

---

## Task 9: Update .env files and final wiring

**Files:**
- Modify: `backend/.env.example`
- Modify: `backend/.env` (user must set ZAI_API_KEY)

- [ ] **Step 1: Update .env.example**

Replace the LLM Validation section in `backend/.env.example`:

```env
# ============================================================================
# LLM Validation
# ============================================================================
LLM_VALIDATION_ENABLED=true
LLM_VALIDATION_PROVIDER=zai

# z.ai (default provider)
ZAI_API_KEY=
ZAI_MODEL=glm-4.7-flash
ZAI_TEMPERATURE=0.2
ZAI_MAX_OUTPUT_TOKENS=2048

# Gemini (legacy — set LLM_VALIDATION_PROVIDER=gemini to use)
# GEMINI_API_KEY=
# GEMINI_MODEL=gemini-2.5-flash
# GEMINI_NER_MODEL=gemini-2.5-flash
# GEMINI_TEMPERATURE=0.2
# GEMINI_MAX_OUTPUT_TOKENS=2048

# Budget
LLM_VALIDATION_BUDGET_USD_PER_JOB=1.00
LLM_VALIDATION_BUDGET_WARN_USD=0.50

# Retrieval
LLM_VALIDATION_CHUNK_SIZE_TOKENS=700
LLM_VALIDATION_CHUNK_OVERLAP_TOKENS=100
LLM_VALIDATION_TOP_K_CHUNKS=5
LLM_VALIDATION_BM25_MIN_SCORE=2.0

# Upload constraints
LLM_VALIDATION_MAX_UPLOAD_MB=25
LLM_VALIDATION_ALLOWED_EXTS=pdf,docx,xlsx

# Sanitization
LLM_VALIDATION_MIN_CONFIDENCE_AUTO_APPROVE=0.90
LLM_VALIDATION_SANITIZED_RETENTION_DAYS=15
LLM_VALIDATION_JOB_RETENTION_DAYS=30

# Rate limiting
LLM_VALIDATION_MAX_CONCURRENT_JOBS_PER_TENANT=3
LLM_VALIDATION_RPM_LIMIT=15
LLM_VALIDATION_MAX_RETRIES=3

# Timeouts
LLM_VALIDATION_PARSE_TIMEOUT_MS=60000
LLM_VALIDATION_LLM_CALL_TIMEOUT_MS=30000
```

- [ ] **Step 2: Remind user to update their .env**

The user needs to add to their `backend/.env`:

```env
LLM_VALIDATION_PROVIDER=zai
ZAI_API_KEY=<their z.ai API key>
ZAI_MODEL=glm-4.7-flash
```

And optionally increase `LLM_VALIDATION_RPM_LIMIT=15` since z.ai has higher limits than Gemini.

- [ ] **Step 3: Commit**

```bash
git add .env.example
git commit -m "chore: update .env.example with z.ai provider config, increase RPM limit defaults"
```

---

## Summary: Security guarantee after all tasks

| Pipeline Step | What sees the text | External API? |
|---|---|---|
| PDF text extraction | `pdf-parse` / `mammoth` (local) | No |
| Block segmentation | `blockSegmenter.service.js` (local) | No |
| Pass A: deny-list | String replacement (local) | No |
| Pass B: regex PII | RegExp matching (local) | No |
| Pass C: NER | `compromise` + dictionaries (local) | No |
| Pass D: span merge | `mergeSpans.js` (local) | No |
| Pass E: verification | RegExp re-check (local) | No |
| **Validation** | **z.ai GLM** — receives **ONLY fully masked text** | **Yes — masked only** |
