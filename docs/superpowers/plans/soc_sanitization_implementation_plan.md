# SOC Report Sanitization System — Implementation Plan

## Goal
Build a Node.js + Express backend that ingests SOC reports, extracts text, detects sensitive information, masks it, and then improves over time through reviewer feedback. The first version must be fully local and must not use cloud APIs or Hugging Face.

## Scope
This document covers:
- First-time SOC upload processing
- Local sanitization pipeline
- Masking and tokenization
- Feedback-driven learning loop
- Node.js + Express implementation approach
- Database design
- API design
- Practical implementation steps for an AI coding agent

This document does **not** include cloud APIs or LLM-based sanitization.

---

## Core Design Principles

1. **Local-first processing**
   All detection and masking should happen inside your backend or internal workers.

2. **Deterministic + rule-driven baseline**
   Start with regex, dictionaries, spaCy NER, Presidio, and custom tokenization.

3. **Preserve usefulness**
   Mask sensitive spans without destroying the document structure.

4. **Learn from feedback, not from raw output**
   The system should improve only from reviewed and confirmed feedback.

5. **Version everything**
   Store versions of rules, dictionaries, and learned patterns so changes can be traced and rolled back.

---

## Recommended Local Stack

### Detection and sanitization layers
| Layer | Tool | Purpose | Where |
|---|---|---|---|
| Regex | Custom rules | Detect obvious PII and vendor-specific patterns | Local |
| NER | spaCy | Detect PERSON, ORG, GPE, LOC, DATE, etc. | Local |
| PII Framework | Microsoft Presidio | Combine regex + NER + custom recognizers | Local |
| Tokenization | Custom module | Replace sensitive spans with stable placeholders | Local |

### Supporting components
- **Node.js + Express** for APIs and orchestration
- **PostgreSQL** for documents, detections, feedback, and learned rules
- **Redis** optional for caching hot rules and dictionaries
- **Object storage / local file storage** for original and sanitized PDFs
- **Background worker** for extraction and processing jobs

---

## End-to-End Flow

### Phase 1: First upload and sanitization
1. User uploads a SOC report.
2. Backend stores the original file securely.
3. Document parser extracts text from PDF pages.
4. Text is broken into blocks:
   - paragraphs
   - tables
   - list items
   - captions
   - OCR text if needed
5. Sanitization pipeline runs in sequence:
   - Regex detection
   - spaCy NER detection
   - Presidio analysis with custom recognizers
   - Merge overlapping detections
   - Apply tokenization or masking
6. Store sanitized text and detection metadata.
7. Show reviewer a side-by-side review interface.

### Phase 2: Feedback and learning
1. Reviewer confirms, rejects, or corrects detections.
2. Backend stores feedback in database.
3. Learning job analyzes repeated feedback.
4. New patterns, exceptions, and thresholds are generated.
5. Learned rules are activated only after validation.
6. Future documents use the improved rule set.

---

## First-Time SOC Processing Pipeline

## 1. Upload handling
When a user uploads a SOC report, the system should:
- validate file type
- store the file securely
- create a document record
- enqueue a processing job

### Recommended upload API
`POST /api/documents/upload`

### Input
- file
- vendorId
- uploadedBy
- documentType

### Output
- documentId
- processingStatus

---

## 2. Text extraction
The backend should extract usable text before sanitization.

### Recommended extraction behavior
- For digitally created PDFs, extract page text directly
- For tables, preserve row and column structure as much as possible
- For scanned PDFs, run OCR only when direct text extraction is empty or insufficient
- Keep page number, block number, and offsets for traceability

### Suggested implementation approach
Use a dedicated parser module in Node.

Example modules:
- `services/pdfParser.service.js`
- `services/ocr.service.js`
- `services/blockSegmenter.service.js`

---

## 3. Block segmentation
Do not sanitize the whole SOC report as one large string.
Split it into logical blocks:
- heading
- paragraph
- bullet list
- table cell
- table row
- OCR block

Each block should carry metadata:
- page number
- block index
- block type
- original text
- start and end offsets if available

This makes detection more accurate and easier to review.

---

## 4. Detection sequence
Run the following detectors in order.

### Layer A: Regex rules
Use for:
- email addresses
- phone numbers
- IP addresses
- URLs
- employee IDs
- ticket numbers
- account numbers
- client codes
- known vendor naming patterns

This layer should be fast and deterministic.

### Layer B: spaCy NER
Use spaCy to detect generic entities such as:
- PERSON
- ORG
- GPE
- LOC
- DATE
- NORP

This helps catch context-based identity information that regex cannot detect.

### Layer C: Presidio
Use Presidio as the orchestration layer for broader recognition.
Configure it with:
- built-in recognizers
- custom regex recognizers
- custom deny list recognizers
- confidence thresholds

Presidio should be used locally.

### Layer D: Custom vendor intelligence
Add your own dictionary-based recognizers for:
- vendor names
- products
- internal tools
- cloud account labels
- project names
- known customer names

This is where your TPRM-specific intelligence grows.

---

## 5. Merge detections
Different detectors will find overlapping spans.
The backend should:
- merge overlaps
- prefer higher confidence spans
- resolve entity type priority
- remove duplicates

### Suggested priority order
1. explicit regex match
2. custom dictionary match
3. Presidio detection
4. spaCy generic NER

If two spans overlap, keep the more specific one.

---

## 6. Tokenization and masking
Use custom tokenization instead of deleting text.

### Recommended behavior
Replace sensitive values with stable placeholders such as:
- `[PERSON_1]`
- `[ORG_1]`
- `[EMAIL_1]`
- `[VENDOR_1]`
- `[LOCATION_1]`

### Why tokenization is better than deletion
- preserves sentence structure
- makes downstream review easier
- keeps context for questionnaire validation
- allows deterministic rehydration if required

### Token mapping
Store a secure mapping of:
- token
- original value
- documentId
- entity type
- createdAt
- createdBy

Example:
- `[ORG_1]` → `Acme Corp`
- `[PERSON_2]` → `John Smith`
- `[EMAIL_3]` → `john.smith@vendor.com`

---

## 7. Sanitized output generation
Create a sanitized representation while preserving structure.

### Output formats
- sanitized plain text
- sanitized JSON blocks
- sanitized table rows
- optional sanitized PDF export later

### Output should include
- documentId
- sanitized content
- redaction summary
- count of detections by type
- confidence summary
- mapping metadata only for internal use

---

## Feedback-Based Learning Loop

This is the improvement engine.

## Learning objective
The system should become more accurate every time a reviewer validates or corrects detections.

## Feedback types
The reviewer should be able to mark each detection as:
- correct
- false positive
- missing entity
- should be generalized
- should be ignored for future documents

## What the system should learn
1. **New dictionary entries**
   - vendor names
   - product names
   - customer names
   - internal team names

2. **New regex patterns**
   - document-specific IDs
   - naming conventions
   - ticket formats
   - unique account identifiers

3. **Exception rules**
   - terms that appear sensitive but should be ignored
   - words that should not be redacted in specific contexts

4. **Threshold tuning**
   - raise or lower confidence thresholds for certain entity types

5. **Context rules**
   - combinations of nearby terms that often indicate sensitive data

---

## Feedback workflow
1. User uploads SOC report.
2. System processes and sanitizes it.
3. Reviewer reviews detections in UI.
4. Reviewer submits feedback.
5. Backend stores feedback entries.
6. Learning job analyzes repeated patterns.
7. New rules are proposed.
8. Rules are validated against test cases.
9. Approved rules are activated.

---

## Learning rules for safe implementation

### Do not learn directly from raw uploads
Only learn from reviewed corrections.

### Require repetition before promotion
Example:
- if the same missed entity type appears in 3 different reports, promote it into a learned rule

### Keep rule versions
Every learned rule should have:
- version number
- source feedback reference
- active/inactive status
- created timestamp

### Keep rollback support
If a learned rule causes false positives, deactivate it quickly.

---

## Database Schema Suggestion

## documents
- id
- vendor_id
- filename
- file_path
- document_type
- upload_status
- created_at
- updated_at

## document_blocks
- id
- document_id
- page_number
- block_index
- block_type
- original_text
- extracted_text
- sanitized_text
- created_at

## detections
- id
- document_id
- block_id
- entity_type
- detected_text
- start_index
- end_index
- confidence
- detector_source
- token_value
- status
- created_at

## feedback
- id
- detection_id
- reviewer_id
- action_type
- corrected_entity_type
- corrected_text
- notes
- created_at

## learned_patterns
- id
- pattern_type
- pattern_value
- entity_type
- source_feedback_id
- confidence_score
- is_active
- version
- created_at

## rule_versions
- id
- version_name
- description
- is_active
- created_at

---

## API Design

## Upload and processing
### `POST /api/documents/upload`
Uploads a SOC report and starts processing.

### `GET /api/documents/:id/status`
Returns processing status.

### `GET /api/documents/:id/sanitized`
Returns sanitized content for review.

## Detections
### `GET /api/documents/:id/detections`
Returns all detections for a document.

### `POST /api/detections/:id/feedback`
Stores reviewer feedback for a detection.

## Learning
### `POST /api/learning/run`
Runs the learning job to update dictionaries, exceptions, and rules.

### `GET /api/rules`
Returns active learned rules.

### `POST /api/rules/:id/activate`
Activates a validated rule.

### `POST /api/rules/:id/deactivate`
Deactivates a rule.

---

## Node.js + Express Folder Structure

```text
src/
  app.js
  server.js
  routes/
    documents.routes.js
    detections.routes.js
    learning.routes.js
    rules.routes.js
  controllers/
    documents.controller.js
    detections.controller.js
    learning.controller.js
    rules.controller.js
  services/
    pdfParser.service.js
    ocr.service.js
    blockSegmenter.service.js
    regexDetector.service.js
    spacyBridge.service.js
    presidio.service.js
    tokenization.service.js
    feedbackLearning.service.js
    ruleEngine.service.js
  jobs/
    processDocument.job.js
    learnFromFeedback.job.js
  models/
    document.model.js
    detection.model.js
    feedback.model.js
    learnedPattern.model.js
  utils/
    mergeSpans.js
    logger.js
    validation.js
```

---

## Implementation Details for Each Layer

## 1. Regex layer
Responsibilities:
- identify obvious patterns
- return exact offsets
- assign high confidence to deterministic patterns

Examples of regex targets:
- emails
- phone numbers
- URLs
- IPs
- IDs
- account references
- client-specific numbering formats

Store regex patterns in the database so they can be updated without code changes.

---

## 2. spaCy layer
Responsibilities:
- detect generic named entities
- find contextual names and locations
- support text that is not easy to capture with regex

spaCy should be integrated locally through a service layer.
Because your backend is Node.js, the cleanest architecture is:
- Node/Express remains the main API server
- a local NLP worker service can expose a simple HTTP endpoint for NER
- the Node backend calls that local service internally

Do not use Hugging Face.

---

## 3. Presidio layer
Responsibilities:
- unify recognition from multiple recognizers
- apply custom recognizers
- normalize results into one detection format

Presidio should be configured with your own custom patterns and entity names.
The backend should treat Presidio as a local internal detector, not a cloud service.

---

## 4. Tokenization layer
Responsibilities:
- create stable placeholder tokens
- preserve reading flow
- map token back to original securely

Token generation should be deterministic within a document, but not guessable across tenants.

Example logic:
- first ORG detected in document becomes `[ORG_1]`
- second ORG becomes `[ORG_2]`
- same original value should reuse the same token within the same document

---

## Feedback Learning Implementation

## Learning job logic
The learning job should:
1. fetch recent feedback
2. group by entity type and phrase pattern
3. find repeated misses or repeated false positives
4. generate proposed rule updates
5. validate those proposals against a test set
6. save approved rules into learned_patterns
7. refresh runtime caches

## Learning thresholds
Suggested default thresholds:
- repeated false negative: promote after 3 confirmed misses
- repeated false positive: add exception after 3 reviewer rejections
- vendor-specific term: promote after 2 confirmations from the same tenant, or 3 across tenants if global

---

## Validation Strategy
Before activating a learned rule:
- test against a synthetic SOC corpus
- ensure recall improves or stays stable
- ensure false positives do not spike
- run regression checks on previous documents

The system should not auto-activate untested rules.

---

## Observability and Audit
Track:
- upload events
- processing events
- detection events
- redaction decisions
- reviewer feedback
- rule changes
- learning job runs

Store logs with timestamps and document IDs.
This is important for traceability and troubleshooting.

---

## Security Considerations
- Keep original SOC files restricted
- Encrypt stored files and token mappings
- Restrict access to rehydration data
- Maintain tenant isolation where needed
- Version rules and keep audit logs
- Ensure no unreviewed feedback is directly converted to production rules

---

## Suggested Build Order

### Step 1
Build document upload, storage, and document record creation.

### Step 2
Implement text extraction and block segmentation.

### Step 3
Implement regex detection.

### Step 4
Integrate spaCy-based local NER.

### Step 5
Integrate Presidio locally with custom recognizers.

### Step 6
Build tokenization and sanitized output generation.

### Step 7
Create reviewer feedback APIs and UI hooks.

### Step 8
Store feedback and create the learning job.

### Step 9
Add learned pattern activation and cache refresh.

### Step 10
Build regression tests and rule rollback support.

---

## Acceptance Criteria for Version 1
The first implementation should:
- process SOC uploads end to end
- extract text from PDFs
- detect sensitive content with regex, spaCy, and Presidio
- mask sensitive content with tokens
- store detections and mappings
- allow reviewer feedback on every detection
- learn from feedback into custom rules and dictionaries
- improve detection quality over time
- work fully in a Node.js + Express backend environment

---

## Notes for the AI Coding Agent
When implementing this system:
- keep the architecture modular
- write pure functions where possible
- store offsets for every detection
- avoid hardcoding patterns in controllers
- keep learning logic separate from request handlers
- use service classes for parsing, detection, tokenization, and learning
- prefer versioned rule updates over direct mutation
- make every decision auditable

---

## Final Summary
The best way to build this product is to start with a local, deterministic sanitization pipeline and then add a feedback-based learning layer. The first version should rely on regex, spaCy, Presidio, and custom tokenization inside Node and Express. Over time, reviewer feedback should update dictionaries, exceptions, regex patterns, and thresholds so the system gets better with every SOC report.

---

## Detailed Implementation Examples

### 1. Regex Detector Service (Node)
```js
// services/regexDetector.service.js
export function runRegexDetection(text, patterns) {
  const detections = [];

  patterns.forEach((p) => {
    const matches = [...text.matchAll(new RegExp(p.regex, 'gi'))];

    matches.forEach((m) => {
      detections.push({
        entityType: p.entityType,
        value: m[0],
        start: m.index,
        end: m.index + m[0].length,
        confidence: 0.99,
        source: 'regex'
      });
    });
  });

  return detections;
}
```

---

### 2. spaCy Bridge Service (Local Worker)

Since Node cannot directly run spaCy, create a small local Python service.

```python
# spacy_service.py
from flask import Flask, request, jsonify
import spacy

app = Flask(__name__)
nlp = spacy.load("en_core_web_lg")

@app.route("/ner", methods=["POST"])
def ner():
    text = request.json.get("text")
    doc = nlp(text)

    entities = []
    for ent in doc.ents:
        entities.append({
            "text": ent.text,
            "label": ent.label_,
            "start": ent.start_char,
            "end": ent.end_char
        })

    return jsonify(entities)
```

Node service call:

```js
// services/spacyBridge.service.js
import axios from 'axios';

export async function runSpacyNER(text) {
  const res = await axios.post('http://localhost:5001/ner', { text });
  return res.data.map(e => ({
    entityType: e.label,
    value: e.text,
    start: e.start,
    end: e.end,
    confidence: 0.85,
    source: 'spacy'
  }));
}
```

---

### 3. Presidio Service (Local)

Run Presidio as a local Python service similar to spaCy.

```python
# presidio_service.py
from presidio_analyzer import AnalyzerEngine
from flask import Flask, request, jsonify

app = Flask(__name__)
analyzer = AnalyzerEngine()

@app.route("/analyze", methods=["POST"])
def analyze():
    text = request.json.get("text")
    results = analyzer.analyze(text=text, language='en')

    output = []
    for r in results:
        output.append({
            "entityType": r.entity_type,
            "start": r.start,
            "end": r.end,
            "confidence": r.score
        })

    return jsonify(output)
```

Node integration:

```js
// services/presidio.service.js
import axios from 'axios';

export async function runPresidio(text) {
  const res = await axios.post('http://localhost:5002/analyze', { text });

  return res.data.map(e => ({
    entityType: e.entityType,
    start: e.start,
    end: e.end,
    confidence: e.confidence,
    source: 'presidio'
  }));
}
```

---

### 4. Merge Span Utility

```js
// utils/mergeSpans.js
export function mergeDetections(detections) {
  detections.sort((a, b) => a.start - b.start);

  const merged = [];

  for (const d of detections) {
    const last = merged[merged.length - 1];

    if (!last || d.start > last.end) {
      merged.push(d);
    } else {
      if (d.confidence > last.confidence) {
        merged[merged.length - 1] = d;
      }
    }
  }

  return merged;
}
```

---

### 5. Tokenization Service

```js
// services/tokenization.service.js
export function tokenizeText(text, detections) {
  let offset = 0;
  const mapping = {};
  const counters = {};

  detections.forEach((d) => {
    if (!counters[d.entityType]) counters[d.entityType] = 1;

    const token = `[${d.entityType}_${counters[d.entityType]++}]`;
    mapping[token] = text.slice(d.start, d.end);

    text =
      text.slice(0, d.start + offset) +
      token +
      text.slice(d.end + offset);

    offset += token.length - (d.end - d.start);
  });

  return { text, mapping };
}
```

---

## Learning Engine Example

```js
// services/feedbackLearning.service.js
export function generatePatternsFromFeedback(feedbackList) {
  const patterns = [];

  feedbackList.forEach((f) => {
    if (f.action_type === 'missed') {
      patterns.push({
        patternType: 'keyword',
        patternValue: f.corrected_text,
        entityType: f.corrected_entity_type
      });
    }
  });

  return patterns;
}
```

---

## End-to-End Processing Job Example

```js
// jobs/processDocument.job.js
export async function processDocument(doc) {
  const textBlocks = await extractBlocks(doc.filePath);

  for (const block of textBlocks) {
    const regexDetections = runRegexDetection(block.text, patterns);
    const spacyDetections = await runSpacyNER(block.text);
    const presidioDetections = await runPresidio(block.text);

    const all = [
      ...regexDetections,
      ...spacyDetections,
      ...presidioDetections
    ];

    const merged = mergeDetections(all);

    const { text: sanitized, mapping } = tokenizeText(block.text, merged);

    // Save results
  }
}
```

---

## What Success Looks Like

After implementation:
- First SOC report gets sanitized with baseline accuracy
- Reviewer corrects mistakes
- System captures feedback
- New rules are generated
- Next SOC report shows fewer misses and fewer false positives

This creates a compounding improvement loop without relying on LLMs or external APIs.
