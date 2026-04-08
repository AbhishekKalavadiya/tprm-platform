# LLM-Based Questionnaire Validation Feature - Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a separate microservice that automatically sanitizes PII/PHI from compliance documents (SOC 2 Type 2, ISO 27001) and validates vendor questionnaire responses using LLM analysis, while keeping the existing TPRM backend unchanged.

**Architecture:** Separate LLM Validation Microservice (Node.js) with Python Presidio subservice for PII detection. The microservice provides REST APIs for document sanitization and LLM-based validation. TPRM backend acts as a proxy with minimal changes. Cloud storage (S3/Azure Blob) required for production deployments.

**Tech Stack:**
- Node.js (microservice), Express.js
- Python (Presidio subservice), FastAPI/Flask
- Microsoft Presidio (PII/PHI detection)
- OpenAI GPT-4 API (primary), with provider abstraction for Azure, AWS Bedrock, Anthropic
- pdf-parse, mammoth, node-xlsx (document parsing)
- MongoDB (microservice database), Mongoose ODM
- AWS S3 or Azure Blob Storage (production file storage)

---

## File Structure

### LLM Validation Microservice Files

```
llm-validation-service/
├── src/
│   ├── routes/
│   │   └── api.routes.js                    # Main API endpoints
│   ├── services/
│   │   ├── DocumentParserService.js        # PDF/Word/Excel parsing
│   │   ├── SanitizationService.js         # PII/PHI detection & masking
│   │   ├── LLMProviderService.js          # Provider abstraction layer
│   │   ├── ValidationEngine.js             # Validation logic & prompts
│   │   ├── DataStoreService.js            # Database operations
│   │   └── ValidationRetentionPolicy.js    # Cleanup jobs
│   ├── models/
│   │   ├── Job.js                         # Validation job tracking
│   │   ├── SanitizedDocument.js             # Stored sanitized documents
│   │   └── ValidationFinding.js             # LLM findings
│   ├── middleware/
│   │   ├── auth.js                         # JWT authentication
│   │   ├── errorHandler.js                 # Global error handling
│   │   ├── rateLimiter.js                  # Rate limiting per tenant
│   │   └── cors.js                         # CORS configuration
│   ├── utils/
│   │   ├── logger.js                       # Structured logging
│   │   ├── s3Client.js                     # AWS S3 integration
│   │   ├── azureClient.js                  # Azure Blob integration (optional)
│   │   └── config.js                       # Environment configuration
│   ├── tests/
│   │   ├── unit/
│   │   │   ├── DocumentParserService.test.js
│   │   │   ├── SanitizationService.test.js
│   │   │   ├── LLMProviderService.test.js
│   │   │   ├── ValidationEngine.test.js
│   │   │   └── DataStoreService.test.js
│   │   └── integration/
│   │       ├── api.routes.test.js
│   │       └── end-to-end.test.js
│   └── server.js                           # Express app entry point
├── presidio-subservice/
│   ├── main.py                              # FastAPI entry point
│   ├── services/
│   │   └── presidio_service.py           # PII detection logic
│   ├── models/
│   │   └── detection_request.py             # Request/response models
│   ├── requirements.txt                       # Python dependencies
│   └── tests/
│       └── test_presidio_service.py
├── package.json
├── .env.example
├── Dockerfile
└── README.md
```

### TPRM Backend Files (Minimal Changes)

```
backend/src/modules/assessments/
├── routes/
│   └── assessment.routes.js                 # Add 5 proxy routes
└── tests/
    └── assessment.routes.validation.test.js   # New integration tests
```

### Frontend Files

```
frontend/src/
├── pages/
│   └── AssessmentDetail.tsx                 # Add validation UI
├── components/
│   ├── DocumentUploadWithSanitization.tsx   # New component
│   ├── SanitizationReviewModal.tsx          # New component
│   ├── ValidationTriggerButton.tsx           # New component
│   └── ValidationFindingsPanel.tsx          # New component
└── services/
    └── api.ts                             # Add validation endpoints
```

---

## Chunk 1: Microservice Foundation Setup

### Task 1: Initialize Microservice Project Structure

**Files:**
- Create: `llm-validation-service/package.json`
- Create: `llm-validation-service/.env.example`
- Create: `llm-validation-service/src/server.js`

- [ ] **Step 1: Create package.json with dependencies**

```json
{
  "name": "llm-validation-service",
  "version": "1.0.0",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js",
    "test": "jest --coverage"
  },
  "dependencies": {
    "express": "^4.18.2",
    "mongoose": "^8.0.3",
    "pdf-parse": "^2.4.5",
    "mammoth": "^1.12.0",
    "node-xlsx": "^0.24.0",
    "axios": "^1.13.2",
    "dotenv": "^16.3.1",
    "winston": "^3.11.0",
    "jsonwebtoken": "^9.0.2",
    "express-rate-limit": "^7.1.5"
  },
  "devDependencies": {
    "nodemon": "^3.0.2",
    "jest": "^29.7.0"
  }
}
```

- [ ] **Step 2: Create .env.example with configuration**

```bash
# LLM Service Configuration
LLM_SERVICE_PORT=5003
NODE_ENV=development

# LLM Provider
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-4

# Database
LLM_SERVICE_DB_URL=mongodb://localhost:27017/llm-validation-service

# Storage
# Local (development)
LOCAL_STORAGE_PATH=../uploads
# Cloud (production)
AWS_S3_BUCKET=llm-validation-docs
AWS_S3_REGION=us-east-1
# Azure (alternative)
AZURE_STORAGE_ACCOUNT=...

# Security
API_SECRET_KEY=your-secret-key

# Retention
SANITIZED_FILE_RETENTION_DAYS=365
VALIDATION_FINDINGS_RETENTION_DAYS=30
```

- [ ] **Step 3: Create basic Express server with health check**

```javascript
// src/server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.LLM_SERVICE_PORT || 5003;

// Middleware
app.use(express.json());
app.use(require('./src/middleware/cors'));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    checks: {
      database: mongoose.connection.readyState === 1 ? 'up' : 'down',
      presidio: 'unknown'  // Will check in later task
    },
    version: '1.0.0'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`LLM Validation Service running on port ${PORT}`);
});

module.exports = app;
```

- [ ] **Step 4: Initialize Git repository and commit**

```bash
cd llm-validation-service
git init
git add .
git commit -m "chore: initialize microservice project structure"
```

---

### Task 2: Set Up Database Connection and Models

**Files:**
- Create: `llm-validation-service/src/models/Job.js`
- Create: `llm-validation-service/src/models/SanitizedDocument.js`
- Create: `llm-validation-service/src/models/ValidationFinding.js`
- Modify: `llm-validation-service/src/server.js`

- [ ] **Step 1: Write test for Job model creation**

```javascript
// tests/unit/Job.test.js
const Job = require('../../src/models/Job');

describe('Job Model', () => {
  it('should create a job with required fields', () => {
    const jobData = {
      assessmentId: 'assessment_123',
      tenantId: 'tenant_456',
      status: 'pending'
    };

    const job = new Job(jobData);
    const saved = await job.save();

    expect(saved.assessmentId).toBe(jobData.assessmentId);
    expect(saved.tenantId).toBe(jobData.tenantId);
    expect(saved.status).toBe(jobData.status);
    expect(saved.createdAt).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/Job.test.js`
Expected: FAIL with "Job model not defined"

- [ ] **Step 3: Implement Job model schema**

```javascript
// src/models/Job.js
const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  assessmentId: {
    type: String,
    required: true,
    index: true
  },
  tenantId: {
    type: String,
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SanitizedDocument'
  },
  completedAt: Date,
  error: String
}, {
  timestamps: true
});

// Indexes for efficient queries
jobSchema.index({ tenantId: 1, status: 1 });

module.exports = mongoose.model('Job', jobSchema);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/Job.test.js`
Expected: PASS

- [ ] **Step 5: Write and test SanitizedDocument model**

```javascript
// src/models/SanitizedDocument.js
const mongoose = require('mongoose');

const sanitizedDocumentSchema = new mongoose.Schema({
  originalFileName: String,
  sanitizedFilePath: String,
  maskingMetadata: [{
    original: String,
    masked: String,
    type: String,
    position: Number
  }],
  approved: {
    type: Boolean,
    default: false
  },
  approvedBy: String,
  approvedAt: Date,
  retentionExpiresAt: Date
}, {
  timestamps: true
});

module.exports = mongoose.model('SanitizedDocument', sanitizedDocumentSchema);
```

- [ ] **Step 6: Write and test ValidationFinding model**

```javascript
// src/models/ValidationFinding.js
const mongoose = require('mongoose');

const validationFindingSchema = new mongoose.Schema({
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true
  },
  assessmentId: String,
  questionId: String,
  responseId: String,
  findingType: {
    type: String,
    enum: ['contradiction', 'evidence_insufficient', 'control_missing']
  },
  severity: {
    type: String,
    enum: ['Critical', 'High', 'Medium', 'Low']
  },
  description: String,
  evidenceReference: String,
  llmProvider: String,
  llmModel: String,
  status: {
    type: String,
    enum: ['active', 'dismissed', 'modified'],
    default: 'active'
  },
  dismissedBy: String,
  dismissedReason: String,
  modifiedBy: String,
  modifiedSeverity: String,
  expiresAt: Date
}, {
  timestamps: true
});

module.exports = mongoose.model('ValidationFinding', validationFindingSchema);
```

- [ ] **Step 7: Connect database in server.js**

```javascript
// Add to src/server.js
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.LLM_SERVICE_DB_URL);
    console.log('✅ MongoDB connected for LLM Validation Service');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }
};

connectDB();
```

- [ ] **Step 8: Commit models and database setup**

```bash
git add src/models/ src/server.js
git commit -m "feat: add database models and connection"
```

---

### Task 3: Implement Document Parser Service

**Files:**
- Create: `llm-validation-service/src/services/DocumentParserService.js`
- Create: `llm-validation-service/tests/unit/DocumentParserService.test.js`

- [ ] **Step 1: Write test for PDF parsing**

```javascript
// tests/unit/DocumentParserService.test.js
const DocumentParserService = require('../../src/services/DocumentParserService');
const fs = require('fs');
const path = require('path');

describe('DocumentParserService - PDF', () => {
  it('should parse PDF and extract text', async () => {
    const testPdfPath = path.join(__dirname, '../fixtures/sample.pdf');
    const result = await DocumentParserService.parsePDF(testPdfPath);

    expect(result.text).toBeDefined();
    expect(result.text).toBeTruthy();
    expect(result.metadata).toBeDefined();
  });

  it('should handle corrupted PDF files', async () => {
    const corruptedPath = path.join(__dirname, '../fixtures/corrupted.pdf');

    await expect(
      DocumentParserService.parsePDF(corruptedPath)
    ).rejects.toThrow('Failed to parse PDF file');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/DocumentParserService.test.js`
Expected: FAIL with "DocumentParserService not defined"

- [ ] **Step 3: Implement PDF parsing with pdf-parse**

```javascript
// src/services/DocumentParserService.js
const fs = require('fs').promises;
const pdfParse = require('pdf-parse');
const path = require('path');

class DocumentParserService {
  static async parsePDF(filePath) {
    try {
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdfParse(dataBuffer);

      return {
        text: data.text,
        metadata: {
          totalPages: data.numpages,
          info: data.info
        },
        structure: {
          type: 'pdf',
          filePath
        }
      };
    } catch (error) {
      throw new Error(`Failed to parse PDF file: ${error.message}`);
    }
  }

  static async detectFileType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const typeMap = {
      '.pdf': 'pdf',
      '.docx': 'word',
      '.xlsx': 'excel'
    };

    return typeMap[ext] || null;
  }
}

module.exports = DocumentParserService;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/DocumentParserService.test.js`
Expected: PASS

- [ ] **Step 5: Write and test Word document parsing**

```javascript
// Add to DocumentParserService.js
const mammoth = require('mammoth');

static async parseWord(filePath) {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const result = await mammoth.convertToHtml({ arrayBuffer: dataBuffer });

    return {
      text: this.htmlToText(result.value),
      metadata: {
        messages: result.messages
      },
      structure: {
        type: 'word',
        filePath
      }
    };
  } catch (error) {
    throw new Error(`Failed to parse Word document: ${error.message}`);
  }
}

static htmlToText(html) {
  // Strip HTML tags, keep basic formatting
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
```

- [ ] **Step 6: Write and test Excel parsing**

```javascript
// Add to DocumentParserService.js
const xlsx = require('node-xlsx');

static async parseExcel(filePath) {
  try {
    const workbook = xlsx.readFile(filePath);
    let allText = '';

    workbook.SheetNames.forEach(sheetName => {
      const worksheet = workbook.Sheets[sheetName];
      const sheetData = xlsx.utils.sheet_to_json(worksheet, { defval: '' });
      allText += JSON.stringify(sheetData) + '\n';
    });

    return {
      text: allText,
      metadata: {
        sheetNames: workbook.SheetNames,
        sheetCount: workbook.SheetNames.length
      },
      structure: {
        type: 'excel',
        filePath
      }
    };
  } catch (error) {
    throw new Error(`Failed to parse Excel file: ${error.message}`);
  }
}

static async parseDocument(filePath) {
  const fileType = await this.detectFileType(filePath);

  switch (fileType) {
    case 'pdf':
      return this.parsePDF(filePath);
    case 'word':
      return this.parseWord(filePath);
    case 'excel':
      return this.parseExcel(filePath);
    default:
      throw new Error(`Unsupported file type: ${fileType}`);
  }
}
```

- [ ] **Step 7: Create fixture files for testing**

```bash
mkdir -p llm-validation-service/tests/fixtures
# Add sample.pdf, sample.docx, sample.xlsx with test content
```

- [ ] **Step 8: Run all parser tests**

Run: `npm test -- tests/unit/DocumentParserService.test.js`
Expected: ALL PASS

- [ ] **Step 9: Commit document parser implementation**

```bash
git add src/services/DocumentParserService.js tests/unit/DocumentParserService.test.js tests/fixtures/
git commit -m "feat: implement document parser service (PDF, Word, Excel)"
```

---

## Chunk 2: Presidio Subservice Integration

### Task 4: Set Up Python Presidio Subservice

**Files:**
- Create: `llm-validation-service/presidio-subservice/main.py`
- Create: `llm-validation-service/presidio-subservice/services/presidio_service.py`
- Create: `llm-validation-service/presidio-subservice/requirements.txt`

- [ ] **Step 1: Write failing test for PII detection**

```python
# presidio-subservice/tests/test_presidio_service.py
import pytest
from presidio_service import detect_pii

def test_detect_person_name():
    text = "John Doe from Acme Corp works with Jane Smith."
    result = detect_pii(text)

    assert result['success'] == True
    assert len(result['entities']) == 2
    assert any(e['type'] == 'PERSON' for e in result['entities'])

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest presidio-subservice/tests/test_presidio_service.py -v`
Expected: FAIL with "presidio_service module not found"

- [ ] **Step 3: Create requirements.txt**

```txt
# presidio-subservice/requirements.txt
fastapi==0.104.1
uvicorn==0.24.0
presidio-analyzer==2.2.345
pydantic==2.5.0
python-multipart==0.0.6
```

- [ ] **Step 4: Implement Presidio service**

```python
# presidio-subservice/services/presidio_service.py
from presidio_analyzer import AnalyzerEngine
from typing import List, Dict
import re

class PresidioService:
    def __init__(self):
        self.analyzer = AnalyzerEngine()

    def detect_pii(self, text: str) -> Dict:
        """Detect PII/PHI entities in text"""
        try:
            results = self.analyzer.analyze(
                text=text,
                language='en',
                entities=['PERSON', 'EMAIL_ADDRESS', 'PHONE_NUMBER', 'IP_ADDRESS', 'URL', 'CREDIT_CARD', 'US_SSN', 'DATE_TIME']
            )

            entities = []
            for result in results:
                entities.append({
                    'type': result.entity_type,
                    'original': result.text,
                    'position': result.start,
                    'confidence': result.score
                })

            return {
                'success': True,
                'entities': entities,
                'statistics': self._calculate_statistics(entities)
            }

        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'entities': [],
                'statistics': {}
            }

    def _calculate_statistics(self, entities: List[Dict]) -> Dict:
        stats = {}
        for entity in entities:
            entity_type = entity['type']
            stats[entity_type] = stats.get(entity_type, 0) + 1

        return {
            'total': len(entities),
            'byType': stats
        }

presidio_service = PresidioService()
```

- [ ] **Step 5: Create FastAPI application**

```python
# presidio-subservice/main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from services.presidio_service import presidio_service
import uvicorn

app = FastAPI(title="Presidio PII Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DetectionRequest(BaseModel):
    text: str

class DetectionResponse(BaseModel):
    success: bool
    entities: list
    statistics: dict
    error: str = None

@app.post("/api/v1/detect-pii", response_model=DetectionResponse)
async def detect_pii_endpoint(request: DetectionRequest):
    result = presidio_service.detect_pii(request.text)

    if not result['success']:
        raise HTTPException(status_code=500, detail=result['error'])

    return DetectionResponse(**result)

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "presidio",
        "presidio_loaded": True
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=5004)
```

- [ ] **Step 6: Run tests**

Run: `pytest presidio-subservice/tests/ -v`
Expected: PASS

- [ ] **Step 7: Commit Presidio subservice**

```bash
git add presidio-subservice/
git commit -m "feat: add Python Presidio subservice for PII detection"
```

### Task 5: Integrate Presidio Subservice into Node.js

**Files:**
- Create: `llm-validation-service/src/services/SanitizationService.js`
- Modify: `llm-validation-service/src/server.js` (health check)

- [ ] **Step 1: Write test for PII detection via subservice**

```javascript
// tests/unit/SanitizationService.test.js
const SanitizationService = require('../../src/services/SanitizationService');

describe('SanitizationService', () => {
  it('should detect and mask PII from text', async () => {
    const testText = "Contact John Doe at john@example.com or call 555-123-4567";
    const result = await SanitizationService.sanitizeText(testText);

    expect(result.sanitizedText).toBeDefined();
    expect(result.maskingMetadata.length).toBeGreaterThan(0);
    expect(result.sanitizedText).not.toContain('John Doe');
    expect(result.sanitizedText).toContain('[NAME]');
    expect(result.sanitizedText).toContain('[EMAIL]');
    expect(result.sanitizedText).toContain('[PHONE]');
  });

  it('should handle Presidio subservice errors', async () => {
    // Mock subservice failure
    const result = await SanitizationService.sanitizeText('');

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/SanitizationService.test.js`
Expected: FAIL with "SanitizationService not defined"

- [ ] **Step 3: Implement SanitizationService with Presidio integration**

```javascript
// src/services/SanitizationService.js
const axios = require('axios');

class SanitizationService {
  static PRESIDIO_SERVICE_URL = process.env.PRESIDIO_SERVICE_URL || 'http://localhost:5004';

  static async sanitizeText(text) {
    try {
      const response = await axios.post(
        `${this.PRESIDIO_SERVICE_URL}/api/v1/detect-pii`,
        { text },
        { timeout: 30000 } // 30 seconds
      );

      const { entities, statistics } = response.data;

      if (entities.length === 0) {
        return {
          success: true,
          sanitizedText: text,
          maskingMetadata: [],
          statistics
        };
      }

      const sanitizedText = this.replaceEntitiesWithPlaceholders(text, entities);

      return {
        success: true,
        sanitizedText,
        maskingMetadata: entities,
        statistics
      };

    } catch (error) {
      console.error('Presidio subservice error:', error.message);
      return {
        success: false,
        error: error.message,
        sanitizedText: null,
        maskingMetadata: [],
        statistics: {}
      };
    }
  }

  static replaceEntitiesWithPlaceholders(text, entities) {
    // Sort entities by position (descending) to replace correctly
    const sortedEntities = [...entities].sort((a, b) => b.position - a.position);

    let result = text;

    sortedEntities.forEach(entity => {
      const { type, original, position } = entity;
      const placeholder = this.getPlaceholder(type);
      const prefix = result.substring(0, position);
      const suffix = result.substring(position + original.length);

      result = prefix + placeholder + suffix;
    });

    return result;
  }

  static getPlaceholder(type) {
    const placeholders = {
      'PERSON': '[NAME]',
      'EMAIL_ADDRESS': '[EMAIL]',
      'PHONE_NUMBER': '[PHONE]',
      'IP_ADDRESS': '[IP_ADDRESS]',
      'URL': '[URL]',
      'CREDIT_CARD': '[CREDIT_CARD]',
      'US_SSN': '[SSN]',
      'DATE_TIME': '[DATE]'
    };

    return placeholders[type] || '[REDACTED]';
  }
}

module.exports = SanitizationService;
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/unit/SanitizationService.test.js`
Expected: PASS

- [ ] **Step 5: Add Presidio health check to main server**

```javascript
// Update src/server.js health check
app.get('/health', async (req, res) => {
  let presidioStatus = 'unknown';

  try {
    const presidioHealth = await axios.get(
      process.env.PRESIDIO_SERVICE_URL || 'http://localhost:5004/health'
    );
    presidioStatus = presidioHealth.data.service === 'presidio' ? 'up' : 'down';
  } catch (error) {
    presidioStatus = 'down';
  }

  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    checks: {
      database: mongoose.connection.readyState === 1 ? 'up' : 'down',
      presidio: presidioStatus
    },
    version: '1.0.0'
  });
});
```

- [ ] **Step 6: Commit sanitization service**

```bash
git add src/services/SanitizationService.js src/server.js
git commit -m "feat: implement sanitization service with Presidio integration"
```

---

## Chunk 3: API Endpoints and File Upload

### Task 6: Implement File Upload and Sanitization Endpoint

**Files:**
- Create: `llm-validation-service/src/routes/api.routes.js`
- Create: `llm-validation-service/src/middleware/upload.js`
- Modify: `llm-validation-service/src/server.js`

- [ ] **Step 1: Write test for file upload endpoint**

```javascript
// tests/integration/api.routes.test.js
const request = require('supertest');
const app = require('../../src/server');

describe('API Routes - File Upload', () => {
  it('should upload and sanitize PDF file', async () => {
    const response = await request(app)
      .post('/api/v1/sanitize')
      .attach('file', 'tests/fixtures/sample.pdf')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.docId).toBeDefined();
    expect(response.body.data.maskingMetadata).toBeDefined();
  });

  it('should reject files larger than 50MB', async () => {
    const largeBuffer = Buffer.alloc(51 * 1024 * 1024); // 51MB

    const response = await request(app)
      .post('/api/v1/sanitize')
      .attach('file', largeBuffer, 'large.pdf')
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain('File size exceeds');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/api.routes.test.js`
Expected: FAIL with "Route not found"

- [ ] **Step 3: Create multer upload middleware**

```javascript
// src/middleware/upload.js
const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = /pdf|docx|xlsx/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const maxSize = 50 * 1024 * 1024; // 50MB

  if (!extname) {
    return cb(new Error('Invalid file type. Only PDF, DOCX, and XLSX are allowed.'), false);
  }

  if (file.size > maxSize) {
    return cb(new Error('File size exceeds 50MB limit.'), false);
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024
  }
});

module.exports = upload;
```

- [ ] **Step 4: Implement sanitize endpoint**

```javascript
// src/routes/api.routes.js
const express = require('express');
const router = express.Router();
const DocumentParserService = require('../services/DocumentParserService');
const SanitizationService = require('../services/SanitizationService');
const DataStoreService = require('../services/DataStoreService');
const upload = require('../middleware/upload');
const { v4: uuidv4 } = require('uuid');

router.post('/api/v1/sanitize', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const { assessmentId, tenantId } = req.body;

    if (!assessmentId || !tenantId) {
      return res.status(400).json({
        success: false,
        message: 'assessmentId and tenantId are required'
      });
    }

    // Parse document
    const parsedDoc = await DocumentParserService.parseDocument(req.file.buffer, req.file.originalname);

    // Sanitize text
    const sanitizationResult = await SanitizationService.sanitizeText(parsedDoc.text);

    if (!sanitizationResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to sanitize document',
        error: sanitizationResult.error
      });
    }

    // Store sanitized document
    const sanitizedDoc = await DataStoreService.saveSanitizedDocument({
      assessmentId,
      tenantId,
      originalFileName: req.file.originalname,
      sanitizedText: sanitizationResult.sanitizedText,
      maskingMetadata: sanitizationResult.maskingMetadata,
      documentType: parsedDoc.structure.type
    });

    res.json({
      success: true,
      data: {
        docId: sanitizedDoc._id,
        sanitizedPreviewUrl: `/api/v1/preview-sanitized/${sanitizedDoc._id}`,
        maskingMetadata: sanitizationResult.maskingMetadata,
        statistics: sanitizationResult.statistics
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Sanitization failed',
      error: error.message
    });
  }
});

module.exports = router;
```

- [ ] **Step 5: Implement DataStoreService methods**

```javascript
// Add to src/services/DataStoreService.js
static async saveSanitizedDocument({ assessmentId, tenantId, originalFileName, sanitizedText, maskingMetadata, documentType }) {
  const SanitizedDocument = require('../models/SanitizedDocument');
  const retentionDate = new Date();
  retentionDate.setDate(retentionDate.getDate() + parseInt(process.env.SANITIZED_FILE_RETENTION_DAYS || 365));

  const doc = new SanitizedDocument({
    assessmentId,
    tenantId,
    originalFileName,
    sanitizedFilePath: null, // Will be set by cloud storage upload
    maskingMetadata,
    retentionExpiresAt: retentionDate
  });

  return await doc.save();
}
```

- [ ] **Step 6: Mount routes in server.js**

```javascript
// Add to src/server.js
const apiRoutes = require('./src/routes/api.routes');

app.use('/api/v1', apiRoutes);
```

- [ ] **Step 7: Run tests**

Run: `npm test -- tests/integration/api.routes.test.js`
Expected: PASS

- [ ] **Step 8: Commit file upload implementation**

```bash
git add src/routes/api.routes.js src/middleware/upload.js tests/integration/api.routes.test.js
git commit -m "feat: implement file upload and sanitization endpoint"
```

---

### Task 7: Implement Cloud Storage Integration

**Files:**
- Create: `llm-validation-service/src/utils/s3Client.js`
- Modify: `llm-validation-service/src/services/DataStoreService.js`
- Modify: `llm-validation-service/src/routes/api.routes.js`

- [ ] **Step 1: Write test for S3 upload**

```javascript
// tests/unit/s3Client.test.js
const s3Client = require('../../src/utils/s3Client');

describe('S3 Client', () => {
  it('should upload file to S3 and return URL', async () => {
    const buffer = Buffer.from('test content');

    const result = await s3Client.uploadFile('test-file.txt', buffer, 'text/plain');

    expect(result.success).toBe(true);
    expect(result.url).toBeDefined();
    expect(result.url).toContain('amazonaws.com');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/s3Client.test.js`
Expected: FAIL with "s3Client module not defined"

- [ ] **Step 3: Implement S3 client**

```javascript
// src/utils/s3Client.js
const AWS = require('aws-sdk');
const fs = require('fs').promises;

class S3Client {
  constructor() {
    if (process.env.AWS_S3_BUCKET) {
      this.s3 = new AWS.S3({
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        region: process.env.AWS_S3_REGION || 'us-east-1'
      });
      this.bucket = process.env.AWS_S3_BUCKET;
      this.useCloudStorage = true;
    } else {
      console.warn('AWS credentials not configured, using local storage');
      this.useCloudStorage = false;
    }
  }

  async uploadFile(fileName, buffer, contentType) {
    if (!this.useCloudStorage) {
      // Fallback to local storage for development
      const localPath = `../uploads/sanitized/${fileName}`;
      await fs.writeFile(localPath, buffer);
      return {
        success: true,
        url: `/uploads/sanitized/${fileName}`,
        path: localPath
      };
    }

    try {
      const key = `sanitized/${Date.now()}-${fileName}`;

      await this.s3.putObject({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ServerSideEncryption: 'AES256' // Encrypt at rest
      }).promise();

      const url = `https://${this.bucket}.s3.amazonaws.com/${key}`;

      return {
        success: true,
        url,
        key,
        path: key
      };
    } catch (error) {
      console.error('S3 upload error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async deleteFile(key) {
    if (!this.useCloudStorage) {
      return { success: true };
    }

    try {
      await this.s3.deleteObject({
        Bucket: this.bucket,
        Key: key
      }).promise();

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = S3Client;
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/unit/s3Client.test.js`
Expected: PASS

- [ ] **Step 5: Update sanitize endpoint to upload to cloud**

```javascript
// Modify src/routes/api.routes.js
const S3Client = require('../utils/s3Client');

// Inside POST /api/v1/sanitize
// After sanitization, upload to S3:
const s3Client = new S3Client();
const buffer = Buffer.from(sanitizationResult.sanitizedText, 'utf-8');
const s3Result = await s3Client.uploadFile(`sanitized_${req.file.originalname}`, buffer, 'text/plain');

if (s3Result.success) {
  // Update document with S3 URL
  sanitizedDoc.sanitizedFilePath = s3Result.key;
  await sanitizedDoc.save();
}

res.json({
  success: true,
  data: {
    docId: sanitizedDoc._id,
    sanitizedPreviewUrl: s3Result.url,
    maskingMetadata: sanitizationResult.maskingMetadata,
    statistics: sanitizationResult.statistics
  }
});
```

- [ ] **Step 6: Commit S3 integration**

```bash
git add src/utils/s3Client.js src/services/DataStoreService.js src/routes/api.routes.js
git commit -m "feat: implement AWS S3 cloud storage integration"
```

---

## Chunk 4: LLM Provider and Validation Logic

### Task 8: Implement LLM Provider Abstraction

**Files:**
- Create: `llm-validation-service/src/services/LLMProviderService.js`
- Create: `llm-validation-service/tests/unit/LLMProviderService.test.js`

- [ ] **Step 1: Write test for OpenAI provider**

```javascript
// tests/unit/LLMProviderService.test.js
const LLMProviderService = require('../../src/services/LLMProviderService');

describe('LLMProviderService - OpenAI', () => {
  it('should call OpenAI API and parse response', async () => {
    const provider = LLMProviderService.getProvider('openai');
    const mockPrompt = 'Test prompt';
    const mockResponse = JSON.stringify({
      contradiction_found: true,
      severity: 'High',
      description: 'Test description'
    });

    // Mock OpenAI API call
    jest.spyOn(provider, 'callOpenAI').mockResolvedValue(mockResponse);

    const result = await provider.validate(mockPrompt);

    expect(result).toBeDefined();
    expect(result.contradiction_found).toBe(true);
    expect(result.severity).toBe('High');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/LLMProviderService.test.js`
Expected: FAIL with "LLMProviderService not defined"

- [ ] **Step 3: Implement OpenAI provider**

```javascript
// src/services/LLMProviderService.js
const { Configuration, OpenAIApi } = require('openai');
const axios = require('axios');

class OpenAIProvider {
  constructor() {
    const configuration = new Configuration({
      apiKey: process.env.OPENAI_API_KEY
    });
    this.openai = new OpenAIApi(configuration);
    this.model = process.env.OPENAI_MODEL || 'gpt-4';
    this.maxTokens = parseInt(process.env.OPENAI_MAX_TOKENS || 4096);
  }

  async validate(prompt) {
    try {
      const response = await this.openai.createChatCompletion({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: this.maxTokens,
        temperature: parseFloat(process.env.OPENAI_TEMPERATURE || 0.3)
      });

      const content = response.choices[0].message.content;

      // Parse JSON response
      return this.parseLLMResponse(content);

    } catch (error) {
      console.error('OpenAI API error:', error.message);
      throw new Error(`LLM validation failed: ${error.message}`);
    }
  }

  parseLLMResponse(content) {
    try {
      return JSON.parse(content);
    } catch (error) {
      // Fallback: extract structured info from text
      return {
        contradiction_found: content.toLowerCase().includes('contradict'),
        severity: 'Medium',
        description: content
      };
    }
  }
}

class LLMProviderService {
  static getProvider(providerName) {
    switch (providerName) {
      case 'openai':
        return new OpenAIProvider();
      case 'azure':
        return new AzureOpenAIProvider(); // Implement similarly
      case 'aws':
        return new AWSBedrockProvider(); // Implement similarly
      default:
        throw new Error(`Unsupported LLM provider: ${providerName}`);
    }
  }
}

module.exports = { LLMProviderService, OpenAIProvider };
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/unit/LLMProviderService.test.js`
Expected: PASS

- [ ] **Step 5: Commit LLM provider implementation**

```bash
git add src/services/LLMProviderService.js tests/unit/LLMProviderService.test.js
git commit -m "feat: implement LLM provider abstraction with OpenAI"
```

### Task 9: Implement Validation Engine

**Files:**
- Create: `llm-validation-service/src/services/ValidationEngine.js`
- Create: `llm-validation-service/tests/unit/ValidationEngine.test.js`

- [ ] **Step 1: Write test for contradiction detection**

```javascript
// tests/unit/ValidationEngine.test.js
const ValidationEngine = require('../../src/services/ValidationEngine');

describe('ValidationEngine', () => {
  it('should detect contradiction between response and document', async () => {
    const response = "Yes, we encrypt all data at rest";
    const document = "Company encrypts only sensitive data at rest, not all data.";
    const question = "Does your organization encrypt data at rest?";

    const result = await ValidationEngine.checkContradiction(question, response, document);

    expect(result.contradiction_found).toBe(true);
    expect(result.severity).toBe('High');
    expect(result.description).toContain('contradict');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/ValidationEngine.test.js`
Expected: FAIL with "ValidationEngine not defined"

- [ ] **Step 3: Implement validation prompts**

```javascript
// src/services/ValidationEngine.js
const { LLMProviderService } = require('./LLMProviderService');

class ValidationEngine {
  static async checkContradiction(question, response, document) {
    const prompt = `You are a compliance analyst reviewing a vendor's questionnaire response against their SOC 2 Type 2 audit report.

Question: ${question}

Vendor Response: "${response}"

SOC 2 Report Excerpt (Sanitized):
"${document}"

Task: Determine if the vendor's response contradicts the SOC 2 report.

Instructions:
1. Analyze the vendor response against the SOC 2 report excerpt
2. Look for contradictions or overstatements
3. If contradiction exists, identify the specific discrepancy

Output format (JSON):
{
  "contradiction_found": true|false,
  "severity": "Critical"|"High"|"Medium"|"Low",
  "description": "Detailed explanation of contradiction",
  "evidence_reference": "Section/Reference from document"
}`;

    const provider = LLMProviderService.getProvider(process.env.LLM_PROVIDER);
    return await provider.validate(prompt);
  }

  static async assessEvidenceSufficiency(question, response, document) {
    const prompt = `You are a compliance analyst evaluating the sufficiency of evidence provided by a vendor.

Question: ${question}

Vendor Response: "${response}"

SOC 2 Report Excerpt (Sanitized):
"${document}"

Task: Evaluate if the vendor's response provides sufficient evidence.

Instructions:
1. Assess the specificity of the vendor's response
2. Compare against the SOC 2 report details
3. Determine if the response is vague, incomplete, or adequately detailed

Output format (JSON):
{
  "sufficiency_rating": "insufficient"|"adequate"|"excellent",
  "severity": "Critical"|"High"|"Medium"|"Low",
  "description": "Detailed explanation of sufficiency",
  "evidence_reference": "Section/Reference from document"
}`;

    const provider = LLMProviderService.getProvider(process.env.LLM_PROVIDER);
    return await provider.validate(prompt);
  }

  static async mapComplianceControls(question, response, document) {
    const prompt = `You are a compliance analyst mapping questionnaire responses to SOC 2 Common Criteria.

Question: ${question}

Vendor Response: "${response}"

SOC 2 Report Excerpt (Sanitized):
"${document}"

Task: Map the question to SOC 2 controls and verify coverage.

Instructions:
1. Identify the relevant SOC 2 control(s)
2. Determine if the SOC 2 report demonstrates implementation
3. Assess the depth of coverage

Output format (JSON):
{
  "control_mapped": true|false,
  "soc2_controls": ["CC6.1"],
  "severity": "Critical"|"High"|"Medium"|"Low",
  "description": "Detailed explanation of control mapping",
  "evidence_reference": "Section/Reference from document"
}`;

    const provider = LLMProviderService.getProvider(process.env.LLM_PROVIDER);
    return await provider.validate(prompt);
  }
}

module.exports = ValidationEngine;
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/unit/ValidationEngine.test.js`
Expected: PASS

- [ ] **Step 5: Commit validation engine**

```bash
git add src/services/ValidationEngine.js tests/unit/ValidationEngine.test.js
git commit -m "feat: implement validation engine with prompts"
```

### Task 10: Implement Validation Orchestration

**Files:**
- Create: `llm-validation-service/src/routes/api.routes.js` (add validate endpoint)
- Modify: `llm-validation-service/src/services/DataStoreService.js`

- [ ] **Step 1: Write test for validation endpoint**

```javascript
// tests/integration/api.routes.test.js
describe('API Routes - Validation', () => {
  it('should create validation job and return jobId', async () => {
    const payload = {
      docId: 'test-doc-id',
      responses: [
        { questionId: 'Q1', answer: 'Yes', text: 'We encrypt data' }
      ],
      questionnaire: {
        title: 'Test Questionnaire',
        type: 'SOC 2 Type 2'
      }
    };

    const response = await request(app)
      .post('/api/v1/validate')
      .send(payload)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.jobId).toBeDefined();
    expect(response.body.data.status).toBe('processing');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/api.routes.test.js`
Expected: FAIL with "Route not found"

- [ ] **Step 3: Implement validate endpoint**

```javascript
// Add to src/routes/api.routes.js
const ValidationEngine = require('../services/ValidationEngine');
const DataStoreService = require('../services/DataStoreService');
const Job = require('../models/Job');

router.post('/api/v1/validate', async (req, res) => {
  try {
    const { docId, responses, questionnaire } = req.body;

    if (!docId || !responses || !questionnaire) {
      return res.status(400).json({
        success: false,
        message: 'docId, responses, and questionnaire are required'
      });
    }

    // Retrieve sanitized document
    const SanitizedDocument = require('../models/SanitizedDocument');
    const doc = await SanitizedDocument.findById(docId);

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }

    // Create job
    const job = new Job({
      assessmentId: req.body.assessmentId || 'unknown',
      tenantId: req.body.tenantId || 'unknown',
      status: 'processing',
      documentId: docId
    });
    await job.save();

    // Process validation asynchronously (don't block response)
    this.processValidationAsync(job._id, doc.sanitizedText, responses, questionnaire);

    res.json({
      success: true,
      data: {
        jobId: job._id,
        status: 'processing'
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Validation job creation failed',
      error: error.message
    });
  }
});

// Async validation processing
router.processValidationAsync = async (jobId, documentText, responses, questionnaire) => {
  try {
    const findings = [];

    // Validate each response
    for (const response of responses) {
      const question = questionnaire.questions.find(q => q.questionId === response.questionId);

      if (!question) continue;

      // Run all three validation checks
      const contradiction = await ValidationEngine.checkContradiction(question.text, response.text, documentText);
      const sufficiency = await ValidationEngine.assessEvidenceSufficiency(question.text, response.text, documentText);
      const controls = await ValidationEngine.mapComplianceControls(question.text, response.text, documentText);

      // Create findings for each check that found issues
      if (contradiction.contradiction_found) {
        findings.push({
          jobId,
          assessmentId: req.body.assessmentId,
          questionId: response.questionId,
          responseId: response._id,
          findingType: 'contradiction',
          severity: contradiction.severity,
          description: contradiction.description,
          evidenceReference: contradiction.evidence_reference
        });
      }

      if (sufficiency.sufficiency_rating === 'insufficient') {
        findings.push({
          jobId,
          assessmentId: req.body.assessmentId,
          questionId: response.questionId,
          responseId: response._id,
          findingType: 'evidence_insufficient',
          severity: sufficiency.severity,
          description: sufficiency.description,
          evidenceReference: sufficiency.evidence_reference
        });
      }

      if (!controls.control_mapped || controls.soc2_controls.length === 0) {
        findings.push({
          jobId,
          assessmentId: req.body.assessmentId,
          questionId: response.questionId,
          responseId: response._id,
          findingType: 'control_missing',
          severity: controls.severity,
          description: controls.description,
          evidenceReference: controls.evidence_reference
        });
      }
    }

    // Save findings
    const ValidationFinding = require('../models/ValidationFinding');
    const expireDate = new Date();
    expireDate.setDate(expireDate.getDate() + parseInt(process.env.VALIDATION_FINDINGS_RETENTION_DAYS || 30));

    for (const finding of findings) {
      finding.expiresAt = expireDate;
      await new ValidationFinding(finding).save();
    }

    // Update job status
    await Job.findByIdAndUpdate(jobId, {
      status: 'completed',
      completedAt: new Date()
    });

  } catch (error) {
    console.error('Validation processing error:', error);
    await Job.findByIdAndUpdate(jobId, {
      status: 'failed',
      error: error.message
    });
  }
};
```

- [ ] **Step 4: Implement findings retrieval endpoint**

```javascript
// Add to src/routes/api.routes.js
router.get('/api/v1/findings/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const Job = require('../models/Job');

    const job = await Job.findById(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    const ValidationFinding = require('../models/ValidationFinding');
    const findings = await ValidationFinding.find({ jobId });

    const summary = {
      total: findings.length,
      bySeverity: {
        Critical: findings.filter(f => f.severity === 'Critical').length,
        High: findings.filter(f => f.severity === 'High').length,
        Medium: findings.filter(f => f.severity === 'Medium').length,
        Low: findings.filter(f => f.severity === 'Low').length
      },
      byType: {
        contradiction: findings.filter(f => f.findingType === 'contradiction').length,
        evidence_insufficient: findings.filter(f => f.findingType === 'evidence_insufficient').length,
        control_missing: findings.filter(f => f.findingType === 'control_missing').length
      }
    };

    res.json({
      success: true,
      data: {
        status: job.status,
        findings,
        summary
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve findings',
      error: error.message
    });
  }
});
```

- [ ] **Step 5: Run tests**

Run: `npm test -- tests/integration/api.routes.test.js`
Expected: PASS

- [ ] **Step 6: Commit validation orchestration**

```bash
git add src/routes/api.routes.js src/services/DataStoreService.js tests/integration/api.routes.test.js
git commit -m "feat: implement validation orchestration and findings retrieval"
```

---

## Chunk 5: TPRM Backend Integration

### Task 11: Add Proxy Routes to TPRM Backend

**Files:**
- Modify: `backend/src/modules/assessments/routes/assessment.routes.js`
- Create: `backend/src/modules/assessments/tests/assessment.routes.validation.test.js`

- [ ] **Step 1: Write test for proxy route**

```javascript
// backend/src/modules/assessments/tests/assessment.routes.validation.test.js
const request = require('supertest');
const app = require('../../server');

describe('Assessment Routes - LLM Validation Proxy', () => {
  it('should forward document upload to LLM service', async () => {
    const response = await request(app)
      .post('/assessments/test-assessment/validate-documents')
      .attach('file', 'test.pdf')
      .expect(200);

    expect(response.body.success).toBe(true);
  });

  it('should return LLM validation findings', async () => {
    const response = await request(app)
      .get('/assessments/test-assessment/validation-findings')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.findings).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- backend/src/modules/assessments/tests/assessment.routes.validation.test.js`
Expected: FAIL with "Route not found"

- [ ] **Step 3: Implement proxy routes**

```javascript
// Add to backend/src/modules/assessments/routes/assessment.routes.js
const axios = require('axios');

// LLM Service URL from environment
const LLM_SERVICE_URL = process.env.LLM_VALIDATION_SERVICE_URL || 'http://localhost:5003';
const LLM_API_KEY = process.env.LLM_VALIDATION_API_KEY || 'shared-secret-key';

// POST /assessments/:id/validate-documents
router.post('/:id/validate-documents', RequirePermission('assessments_validate'), async (req, res) => {
  try {
    const { id } = req.params;

    // Forward to LLM service
    const llmResponse = await axios.post(
      `${LLM_SERVICE_URL}/api/v1/sanitize`,
      req.file,
      {
        headers: {
          'x-api-key': LLM_API_KEY,
          'Content-Type': 'multipart/form-data'
        },
        maxBodyLength: Infinity // Important for file uploads
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    console.error('LLM service proxy error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to contact LLM validation service',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// GET /assessments/:id/preview-sanitized/:docId
router.get('/:id/preview-sanitized/:docId', RequirePermission('assessments_view'), async (req, res) => {
  try {
    const { docId } = req.params;

    const llmResponse = await axios.get(
      `${LLM_SERVICE_URL}/api/v1/preview-sanitized/${docId}`,
      {
        headers: { 'x-api-key': LLM_API_KEY }
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve sanitized document preview'
    });
  }
});

// POST /assessments/:id/approve-sanitized/:docId
router.post('/:id/approve-sanitized/:docId', RequirePermission('assessments_validate'), async (req, res) => {
  try {
    const { docId } = req.params;

    const llmResponse = await axios.post(
      `${LLM_SERVICE_URL}/api/v1/documents/${docId}/approve`,
      { approved: true },
      {
        headers: { 'x-api-key': LLM_API_KEY }
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to approve sanitized document'
    });
  }
});

// POST /assessments/:id/validate (trigger validation)
router.post('/:id/validate', RequirePermission('assessments_validate'), async (req, res) => {
  try {
    const { id } = req.params;
    const { docId, responses, questionnaire } = req.body;

    // Fetch responses from assessment
    const Assessment = req.db.models.Assessment || require('../models/Assessment')(req.db);
    const assessment = await Assessment.findById(id);

    if (!assessment) {
      return res.status(404).json({
        success: false,
        message: 'Assessment not found'
      });
    }

    const llmResponse = await axios.post(
      `${LLM_SERVICE_URL}/api/v1/validate`,
      {
        docId,
        responses: assessment.responses,
        questionnaire: req.body.questionnaire,
        assessmentId: id,
        tenantId: req.tenant._id
      },
      {
        headers: { 'x-api-key': LLM_API_KEY }
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to trigger validation'
    });
  }
});

// GET /assessments/:id/validate-status
router.get('/:id/validate-status', RequirePermission('assessments_view'), async (req, res) => {
  try {
    const { id } = req.params;
    const { jobId } = req.query;

    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: 'jobId is required'
      });
    }

    const llmResponse = await axios.get(
      `${LLM_SERVICE_URL}/api/v1/findings/${jobId}`,
      {
        headers: { 'x-api-key': LLM_API_KEY }
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve validation status'
    });
  }
});

// GET /assessments/:id/validation-findings
router.get('/:id/validation-findings', RequirePermission('assessments_view'), async (req, res) => {
  try {
    const { id } = req.params;
    const { jobId } = req.query;

    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: 'jobId is required'
      });
    }

    const llmResponse = await axios.get(
      `${LLM_SERVICE_URL}/api/v1/findings/${jobId}`,
      {
        headers: { 'x-api-key': LLM_API_KEY }
      }
    );

    res.json(llmResponse.data);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve validation findings'
    });
  }
});
```

- [ ] **Step 4: Run tests**

Run: `npm test -- backend/src/modules/assessments/tests/assessment.routes.validation.test.js`
Expected: PASS

- [ ] **Step 5: Commit TPRM backend changes**

```bash
cd ../backend
git add src/modules/assessments/routes/assessment.routes.js src/modules/assessments/tests/assessment.routes.validation.test.js
git commit -m "feat: add LLM validation proxy routes to TPRM backend"
```

---

## Chunk 6: Frontend Implementation

### Task 12: Implement Document Upload Component

**Files:**
- Create: `frontend/src/components/DocumentUploadWithSanitization.tsx`
- Modify: `frontend/src/pages/AssessmentDetail.tsx`

- [ ] **Step 1: Write test for file upload**

```typescript
// DocumentUploadWithSanitization.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import DocumentUploadWithSanitization from './DocumentUploadWithSanitization';

describe('DocumentUploadWithSanitization', () => {
  it('should render file drop zone', () => {
    render(<DocumentUploadWithSanitization assessmentId="test-123" onSanitized={jest.fn()} />);
    expect(screen.getByText(/Upload.*Document/)).toBeInTheDocument();
  });

  it('should handle file selection and call onSanitized', async () => {
    const mockOnSanitized = jest.fn();
    render(<DocumentUploadWithSanitization assessmentId="test-123" onSanitized={mockOnSanitized} />);

    const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
    const input = screen.getByLabelText(/upload.*document/i);

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(mockOnSanitized).toHaveBeenCalled());
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- frontend/src/components/DocumentUploadWithSanitization.test.tsx`
Expected: FAIL with "Component not defined"

- [ ] **Step 3: Implement DocumentUploadWithSanitization component**

```typescript
// frontend/src/components/DocumentUploadWithSanitization.tsx
import React, { useState, useCallback } from 'react';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import api from '../services/api';

interface DocumentUploadWithSanitizationProps {
  assessmentId: string;
  onSanitized: (docId: string) => void;
  onError: (error: string) => void;
}

export const DocumentUploadWithSanitization: React.FC<DocumentUploadWithSanitizationProps> = ({
  assessmentId,
  onSanitized,
  onError
}) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileUpload = useCallback(async (file: File) => {
    // Validate file type
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (!validTypes.includes(file.type)) {
      onError('Invalid file type. Only PDF, DOCX, and XLSX are allowed.');
      return;
    }

    // Validate file size (50MB)
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      onError('File size exceeds 50MB limit.');
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('assessmentId', assessmentId);

      const response = await api.post(`/assessments/${assessmentId}/validate-documents`, formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded / progressEvent.total) * 100);
            setProgress(percent);
          }
        }
      });

      if (response.data.success) {
        onSanitized(response.data.data.docId);
      } else {
        onError(response.data.message || 'Upload failed');
      }
    } catch (error) {
      onError('Failed to upload document');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }, [assessmentId, onSanitized, onError]);

  return (
    <div className="space-y-4">
      <div className="border-2 border-dashed border-slate-300 rounded-lg p-8">
        <div className="flex flex-col items-center justify-center space-y-2">
          <Upload className="h-12 w-12 text-slate-400" />
          <p className="text-sm text-slate-600">
            Drag and drop your SOC 2 Type 2 or ISO 27001 document here
          </p>
          <p className="text-xs text-slate-500">
            Supports PDF, DOCX, XLSX (Max 50MB)
          </p>
          <input
            type="file"
            accept=".pdf,.docx,.xlsx"
            className="hidden"
            id="document-upload"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
          <label
            htmlFor="document-upload"
            className="cursor-pointer bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {uploading ? `Uploading... ${progress}%` : 'Choose File'}
          </label>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 4: Run tests**

Run: `npm test -- frontend/src/components/DocumentUploadWithSanitization.test.tsx`
Expected: PASS

- [ ] **Step 5: Add component to AssessmentDetail page**

```typescript
// Add import to frontend/src/pages/AssessmentDetail.tsx
import { DocumentUploadWithSanitization } from '../components/DocumentUploadWithSanitization';

// Add state to AssessmentDetail component
const [sanitizedDocId, setSanitizedDocId] = useState<string | null>(null);

// Add handler
const handleDocumentSanitized = (docId: string) => {
  setSanitizedDocId(docId);
};

// Add to JSX (in appropriate tab)
{sanitizedDocId && (
  <div className="space-y-4">
    <h3 className="text-lg font-semibold">Document Sanitized</h3>
    <p className="text-sm text-slate-600">
      Your document has been sanitized and is ready for review.
    </p>
  </div>
)}
```

- [ ] **Step 6: Commit frontend component**

```bash
cd frontend
git add src/components/DocumentUploadWithSanitization.tsx src/pages/AssessmentDetail.tsx
git commit -m "feat: implement document upload with sanitization component"
```

### Task 13: Implement Sanitization Review Modal

**Files:**
- Create: `frontend/src/components/SanitizationReviewModal.tsx`
- Modify: `frontend/src/pages/AssessmentDetail.tsx`

- [ ] **Step 1: Write test for sanitization review modal**

```typescript
// SanitizationReviewModal.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import SanitizationReviewModal from './SanitizationReviewModal';

describe('SanitizationReviewModal', () => {
  it('should display masked entities list', () => {
    const mockMetadata = [
      { type: 'PERSON', original: 'John Doe', masked: '[NAME]' }
    ];

    render(<SanitizationReviewModal
      docId="test-doc"
      maskingMetadata={mockMetadata}
      onApprove={jest.fn()}
      onReject={jest.fn()}
    />);

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('[NAME]')).toBeInTheDocument();
  });

  it('should call onApprove when approve button clicked', async () => {
    const mockOnApprove = jest.fn();
    render(<SanitizationReviewModal
      docId="test-doc"
      maskingMetadata={[]}
      onApprove={mockOnApprove}
      onReject={jest.fn()}
    />);

    const approveButton = screen.getByText(/Approve/i);
    fireEvent.click(approveButton);

    await waitFor(() => expect(mockOnApprove).toHaveBeenCalled());
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- frontend/src/components/SanitizationReviewModal.test.tsx`
Expected: FAIL with "Component not defined"

- [ ] **Step 3: Implement SanitizationReviewModal component**

```typescript
// frontend/src/components/SanitizationReviewModal.tsx
import React from 'react';
import { X, Shield, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';

interface SanitizationReviewModalProps {
  isOpen: boolean;
  docId: string;
  maskingMetadata: Array<{
    type: string;
    original: string;
    masked: string;
  }>;
  onApprove: () => void;
  onReject: () => void;
}

export const SanitizationReviewModal: React.FC<SanitizationReviewModalProps> = ({
  isOpen,
  docId,
  maskingMetadata,
  onApprove,
  onReject
}) => {
  const entityTypeColors = {
    PERSON: 'bg-red-100 text-red-800',
    EMAIL_ADDRESS: 'bg-blue-100 text-blue-800',
    PHONE_NUMBER: 'bg-green-100 text-green-800',
    ADDRESS: 'bg-yellow-100 text-yellow-800',
    US_SSN: 'bg-purple-100 text-purple-800',
    CREDIT_CARD: 'bg-orange-100 text-orange-800'
  };

  const getStatistics = () => {
    const stats: Record<string, number> = {};
    maskingMetadata.forEach(entity => {
      stats[entity.type] = (stats[entity.type] || 0) + 1;
    });

    return stats;
  };

  const stats = getStatistics();

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Review Sanitized Document</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Statistics */}
          <div className="bg-slate-50 rounded-lg p-4">
            <h4 className="font-semibold mb-3 flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Sanitization Summary
            </h4>
            <p className="text-sm text-slate-600">
              {maskingMetadata.length} entities detected and masked for privacy protection.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {Object.entries(stats).map(([type, count]) => (
                <Badge key={type} variant="outline" className={entityTypeColors[type] || ''}>
                  {type}: {count}
                </Badge>
              ))}
            </div>
          </div>

          {/* Masked Entities List */}
          <div className="border rounded-lg p-4 max-h-96 overflow-y-auto">
            <h4 className="font-semibold mb-3">Detected PII/PHI</h4>
            <p className="text-sm text-slate-600 mb-4">
              Review the detected entities below. Click "Approve" to proceed with LLM validation,
              or "Reject" to upload a different document.
            </p>

            <div className="space-y-2">
              {maskingMetadata.map((entity, index) => (
                <div key={index} className="flex items-start gap-3 p-2 hover:bg-slate-50 rounded">
                  <Badge className={entityTypeColors[entity.type] || 'bg-gray-100'}>
                    {entity.type}
                  </Badge>
                  <div className="flex-1">
                    <div className="line-through text-slate-400 text-sm">
                      {entity.original}
                    </div>
                    <div className="text-slate-900 font-medium text-sm">
                      {entity.masked}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end">
            <button
              onClick={onReject}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Reject
            </button>
            <button
              onClick={onApprove}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
            >
              Approve & Proceed to Validation
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
```

- [ ] **Step 4: Run tests**

Run: `npm test -- frontend/src/components/SanitizationReviewModal.test.tsx`
Expected: PASS

- [ ] **Step 5: Add modal to AssessmentDetail and connect handlers**

```typescript
// Add to frontend/src/pages/AssessmentDetail.tsx
const [showSanitizationModal, setShowSanitizationModal] = useState(false);

const handleApproveSanitization = async (docId: string) => {
  try {
    const response = await api.post(`/assessments/${id}/approve-sanitized/${docId}`);

    if (response.data.success) {
      setShowSanitizationModal(false);
      // Enable validation trigger
    }
  } catch (error) {
    showToast('Failed to approve sanitization', 'error');
  }
};

// Update JSX
<SanitizationReviewModal
  isOpen={showSanitizationModal}
  docId={sanitizedDocId || ''}
  maskingMetadata={[]} // Will fetch from API
  onApprove={handleApproveSanitization}
  onReject={() => setShowSanitizationModal(false)}
/>
```

- [ ] **Step 6: Commit sanitization review modal**

```bash
git add src/components/SanitizationReviewModal.tsx src/pages/AssessmentDetail.tsx
git commit -m "feat: implement sanitization review modal"
```

### Task 14: Implement Validation Findings Panel

**Files:**
- Create: `frontend/src/components/ValidationFindingsPanel.tsx`
- Modify: `frontend/src/pages/AssessmentDetail.tsx`

- [ ] **Step 1: Write test for findings panel**

```typescript
// ValidationFindingsPanel.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import ValidationFindingsPanel from './ValidationFindingsPanel';

describe('ValidationFindingsPanel', () => {
  const mockFindings = [
    {
      _id: 'finding-1',
      questionId: 'Q1',
      questionText: 'Does your organization encrypt data?',
      vendorResponse: 'Yes',
      findingType: 'contradiction',
      severity: 'High',
      description: 'Contradiction detected...',
      evidenceReference: 'Page 15'
    }
  ];

  it('should display findings grouped by question', () => {
    render(<ValidationFindingsPanel findings={mockFindings} />);

    expect(screen.getByText(/High/i)).toBeInTheDocument();
    expect(screen.getByText(/Contradiction/i)).toBeInTheDocument();
  });

  it('should allow severity modification', async () => {
    const mockOnChange = jest.fn();
    render(<ValidationFindingsPanel
      findings={mockFindings}
      onSeverityChange={mockOnChange}
    />);

    const severitySelect = screen.getByLabelText(/severity/i);
    fireEvent.change(severitySelect, { target: { value: 'Medium' } });

    await waitFor(() => expect(mockOnChange).toHaveBeenCalled());
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- frontend/src/components/ValidationFindingsPanel.test.tsx`
Expected: FAIL with "Component not defined"

- [ ] **Step 3: Implement ValidationFindingsPanel component**

```typescript
// frontend/src/components/ValidationFindingsPanel.tsx
import React, { useState } from 'react';
import { AlertCircle, CheckCircle, X, ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

interface ValidationFindingsPanelProps {
  findings: Array<{
    _id: string;
    questionId: string;
    questionText: string;
    vendorResponse: string;
    findingType: string;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    description: string;
    evidenceReference: string;
  }>;
  onSeverityChange: (findingId: string, severity: string) => void;
  onDismissFinding: (findingId: string, reason: string) => void;
}

export const ValidationFindingsPanel: React.FC<ValidationFindingsPanelProps> = ({
  findings,
  onSeverityChange,
  onDismissFinding
}) => {
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [severityChanges, setSeverityChanges] = useState<Record<string, string>>({});
  const [dismissReasons, setDismissReasons] = useState<Record<string, string>>({});

  const severityColors = {
    Critical: 'bg-red-100 text-red-800 border-red-300',
    High: 'bg-orange-100 text-orange-800 border-orange-300',
    Medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    Low: 'bg-blue-100 text-blue-800 border-blue-300'
  };

  const toggleQuestion = (questionId: string) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(questionId)) {
      newExpanded.delete(questionId);
    } else {
      newExpanded.add(questionId);
    }
    setExpandedQuestions(newExpanded);
  };

  const handleSeverityChange = (findingId: string, newSeverity: string) => {
    setSeverityChanges(prev => ({ ...prev, [findingId]: newSeverity }));
    onSeverityChange(findingId, newSeverity);
  };

  const handleDismiss = (findingId: string) => {
    const reason = dismissReasons[findingId] || '';
    if (!reason.trim()) {
      alert('Please provide a reason for dismissing this finding.');
      return;
    }
    onDismissFinding(findingId, reason);
    setDismissReasons(prev => ({ ...prev, [findingId]: '' }));
  };

  const groupFindingsByQuestion = () => {
    const grouped: Record<string, typeof findings> = {};
    findings.forEach(finding => {
      if (!grouped[finding.questionId]) {
        grouped[finding.questionId] = [];
      }
      grouped[finding.questionId].push(finding);
    });
    return grouped;
  };

  if (findings.length === 0) {
    return (
      <div className="text-center py-8 text-slate-600">
        <CheckCircle className="h-12 w-12 mx-auto text-green-600 mb-3" />
        <p className="text-lg font-semibold">No findings detected</p>
        <p className="text-sm">The LLM validation did not identify any issues with the vendor's responses.</p>
      </div>
    );
  }

  const groupedFindings = groupFindingsByQuestion();

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="bg-slate-50 rounded-lg p-4">
        <h4 className="font-semibold mb-3">Validation Summary</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {(['Critical', 'High', 'Medium', 'Low'] as const).map(severity => {
            const count = findings.filter(f => f.severity === severity).length;
            return (
              <div key={severity} className={`p-3 rounded-lg border-2 ${severityColors[severity]}`}>
                <div className="font-semibold">{severity}</div>
                <div className="text-2xl font-bold">{count}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Findings by Question */}
      {Object.entries(groupedFindings).map(([questionId, questionFindings]) => {
        const isExpanded = expandedQuestions.has(questionId);
        const question = questionFindings[0].questionText;

        return (
          <div key={questionId} className="border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleQuestion(questionId)}
              className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors"
            >
              <div className="flex-1 text-left">
                <div className="font-medium text-sm">{question.substring(0, 150)}</div>
                {question.length > 150 && <span className="text-slate-500">...</span>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-slate-200">
                  {questionFindings.length} {questionFindings.length === 1 ? 'Finding' : 'Findings'}
                </Badge>
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </button>

            {isExpanded && (
              <div className="border-t space-y-3 p-4">
                {questionFindings.map(finding => {
                  const currentSeverity = severityChanges[finding._id] || finding.severity;

                  return (
                    <div key={finding._id} className={`p-4 rounded-lg border-2 ${severityColors[finding.severity]}`}>
                      {/* Finding Header */}
                      <div className="flex items-start gap-2 mb-2">
                        <Badge className="text-xs">
                          {finding.findingType.replace('_', ' ').toUpperCase()}
                        </Badge>
                        <div className="flex-1">
                          <div className="font-medium">Vendor Response:</div>
                          <div className="text-slate-700">{finding.vendorResponse}</div>
                        </div>
                      </div>

                      {/* Finding Description */}
                      <div className="space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <div className="font-medium text-sm">Finding:</div>
                            <div className="text-sm text-slate-700">{finding.description}</div>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600">
                          <span className="font-medium">Evidence:</span> {finding.evidenceReference}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-3 pt-3">
                        {/* Severity Dropdown */}
                        <div className="flex-1">
                          <label className="text-xs font-medium mb-1">Severity:</label>
                          <Select
                            value={currentSeverity}
                            onValueChange={(value) => handleSeverityChange(finding._id, value)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Critical">Critical</SelectItem>
                              <SelectItem value="High">High</SelectItem>
                              <SelectItem value="Medium">Medium</SelectItem>
                              <SelectItem value="Low">Low</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Dismiss Button */}
                        <div className="flex-1">
                          <input
                            type="text"
                            placeholder="Dismiss reason (optional)"
                            value={dismissReasons[finding._id] || ''}
                            onChange={(e) => setDismissReasons(prev => ({ ...prev, [finding._id]: e.target.value }))}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                          />
                          <button
                            onClick={() => handleDismiss(finding._id)}
                            className="px-3 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition-colors"
                          >
                            <X className="h-4 w-4 mr-2" />
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
```

- [ ] **Step 4: Run tests**

Run: `npm test -- frontend/src/components/ValidationFindingsPanel.test.tsx`
Expected: PASS

- [ ] **Step 5: Add findings panel to AssessmentDetail and integrate**

```typescript
// Add to frontend/src/pages/AssessmentDetail.tsx
const [validationFindings, setValidationFindings] = useState<any[]>([]);
const [showFindings, setShowFindings] = useState(false);

const fetchValidationFindings = async () => {
  try {
    const response = await api.get(`/assessments/${id}/validation-findings?jobId=${jobId}`);
    if (response.data.success) {
      setValidationFindings(response.data.data.findings);
      setShowFindings(true);
    }
  } catch (error) {
    showToast('Failed to load validation findings', 'error');
  }
};

// Update JSX to show findings panel when available
{validationFindings.length > 0 && showFindings && (
  <ValidationFindingsPanel
    findings={validationFindings}
    onSeverityChange={(findingId, severity) => {/* Handle */}}
    onDismissFinding={(findingId, reason) => {/* Handle */}}
  />
)}
```

- [ ] **Step 6: Commit validation findings panel**

```bash
git add src/components/ValidationFindingsPanel.tsx src/pages/AssessmentDetail.tsx
git commit -m "feat: implement validation findings panel with severity editing"
```

---

## Chunk 7: Final Integration and Testing

### Task 15: Implement Validation Retention Policy

**Files:**
- Create: `llm-validation-service/src/services/ValidationRetentionPolicy.js`
- Modify: `llm-validation-service/src/server.js`

- [ ] **Step 1: Write test for retention policy**

```javascript
// tests/unit/ValidationRetentionPolicy.test.js
const ValidationRetentionPolicy = require('../../src/services/ValidationRetentionPolicy');

describe('ValidationRetentionPolicy', () => {
  it('should delete expired findings', async () => {
    await ValidationRetentionPolicy.cleanupExpiredRecords();

    // Verify expired records are deleted (mock database query)
    expect(//).toHaveBeenCalledWith('deleteMany', expect.anything());
  });

  it('should not delete active findings', async () => {
    await ValidationRetentionPolicy.cleanupExpiredRecords();

    // Verify active findings are preserved
    expect(//).not.toHaveBeenCalledWith('deleteMany', expect.objectContaining({
      expiresAt: { $gt: new Date() }
    }));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/ValidationRetentionPolicy.test.js`
Expected: FAIL with "ValidationRetentionPolicy not defined"

- [ ] **Step 3: Implement retention policy**

```javascript
// src/services/ValidationRetentionPolicy.js
const nodeCron = require('node-cron');
const Job = require('../models/Job');
const SanitizedDocument = require('../models/SanitizedDocument');
const ValidationFinding = require('../models/ValidationFinding');

class ValidationRetentionPolicy {
  static startCleanupJob() {
    // Run daily at 2 AM
    this.cronJob = nodeCron.schedule('0 2 * * *', async () => {
      console.log('Running retention policy cleanup...');
      await this.cleanupExpiredRecords();
    });
  }

  static async cleanupExpiredRecords() {
    const now = new Date();

    // Delete expired findings (30 days)
    const findingsDeleted = await ValidationFinding.deleteMany({
      expiresAt: { $lt: now }
    });

    console.log(`Deleted ${findingsDeleted.deletedCount} expired validation findings`);

    // Delete expired sanitized documents (1 year)
    const documentsDeleted = await SanitizedDocument.deleteMany({
      retentionExpiresAt: { $lt: now },
      approved: false // Only delete expired, unapproved documents
    });

    console.log(`Deleted ${documentsDeleted.deletedCount} expired sanitized documents`);

    // Mark expired jobs as failed (cleanup)
    await Job.updateMany(
      { status: 'processing', createdAt: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
      { status: 'failed', error: 'Job expired during retention cleanup' }
    );
  }
}

module.exports = ValidationRetentionPolicy;
```

- [ ] **Step 4: Start retention job in server.js**

```javascript
// Add to src/server.js
const ValidationRetentionPolicy = require('./src/services/ValidationRetentionPolicy');

// After database connection
ValidationRetentionPolicy.startCleanupJob();

// Graceful shutdown
process.on('SIGTERM', async () => {
  if (ValidationRetentionPolicy.cronJob) {
    ValidationRetentionPolicy.cronJob.stop();
  }
  console.log('Retention policy cleanup stopped');
});
```

- [ ] **Step 5: Run tests**

Run: `npm test -- tests/unit/ValidationRetentionPolicy.test.js`
Expected: PASS

- [ ] **Step 6: Commit retention policy**

```bash
git add src/services/ValidationRetentionPolicy.js src/server.js
git commit -m "feat: implement validation findings retention policy (30 days)"
```

### Task 16: End-to-End Integration Testing

**Files:**
- Create: `llm-validation-service/tests/integration/end-to-end.test.js`

- [ ] **Step 1: Write E2E test for full workflow**

```javascript
// tests/integration/end-to-end.test.js
const request = require('supertest');
const app = require('../../src/server');

describe('End-to-End Validation Workflow', () => {
  it('should complete full workflow: upload → sanitize → validate → findings', async () => {
    // 1. Upload document
    const uploadResponse = await request(app)
      .post('/api/v1/sanitize')
      .attach('file', 'tests/fixtures/sample.pdf')
      .field('assessmentId', 'test-assessment')
      .field('tenantId', 'test-tenant')
      .expect(200);

    const docId = uploadResponse.body.data.docId;

    // 2. Approve sanitization
    await request(app)
      .post(`/api/v1/documents/${docId}/approve`)
      .send({ approved: true })
      .expect(200);

    // 3. Trigger validation
    const validateResponse = await request(app)
      .post('/api/v1/validate')
      .send({
        docId,
        responses: [{ questionId: 'Q1', answer: 'Yes', text: 'We encrypt data' }],
        questionnaire: { title: 'Test' },
        assessmentId: 'test-assessment',
        tenantId: 'test-tenant'
      })
      .expect(200);

    const jobId = validateResponse.body.data.jobId;

    // 4. Wait for completion (poll in test)
    let findings = null;
    for (let i = 0; i < 30; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Poll every second

      const statusResponse = await request(app)
        .get(`/api/v1/findings/${jobId}`)
        .expect(200);

      if (statusResponse.body.data.status === 'completed') {
        findings = statusResponse.body.data.findings;
        break;
      }
    }

    // 5. Verify findings
    expect(findings).toBeDefined();
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]).toHaveProperty('severity');
    expect(findings[0]).toHaveProperty('description');
  }, 30000); // 30 second timeout
});
```

- [ ] **Step 2: Run E2E test**

Run: `npm test -- tests/integration/end-to-end.test.js`
Expected: PASS

- [ ] **Step 3: Commit E2E tests**

```bash
git add tests/integration/end-to-end.test.js tests/fixtures/sample.pdf
git commit -m "test: add end-to-end integration test for validation workflow"
```

---

## Completion Checklist

### Backend (LLM Microservice)
- [ ] Microservice project structure created
- [ ] Database models (Job, SanitizedDocument, ValidationFinding) implemented
- [ ] Document parser service (PDF, Word, Excel) working
- [ ] Python Presidio subservice operational
- [ ] Sanitization service with PII masking working
- [ ] LLM provider abstraction layer implemented
- [ ] Validation engine with prompts implemented
- [ ] File upload and sanitization endpoint working
- [ ] Cloud storage (S3/Azure) integration complete
- [ ] Validation orchestration and findings retrieval working
- [ ] Retention policy (30 days for findings, 1 year for documents) active
- [ ] All unit tests passing
- [ ] All integration tests passing
- [ ] E2E workflow test passing

### TPRM Backend
- [ ] Proxy routes to LLM service added
- [ ] API integration tests passing
- [ ] Environment variables documented in .env.example

### Frontend
- [ ] Document upload component implemented and tested
- [ ] Sanitization review modal implemented and tested
- [ ] Validation findings panel implemented and tested
- [ ] Integration with AssessmentDetail page complete
- [ ] API service methods added
- [ ] All component tests passing

### Documentation & Deployment
- [ ] README.md created for LLM microservice
- [ ] API documentation complete
- [ ] Docker configuration provided
- [ ] Environment variables documented
- [ ] Deployment guide written

---

## Notes for Implementers

### Key Integration Points

1. **TPRM Backend → LLM Microservice**:
   - URL: `process.env.LLM_VALIDATION_SERVICE_URL`
   - Authentication: `x-api-key` header
   - All proxy routes follow same patterns as existing TPRM routes

2. **LLM Microservice → Presidio Subservice**:
   - URL: `http://localhost:5004/api/v1/detect-pii`
   - Response format: `{ success, entities, statistics, error }`
   - Handle service downtime gracefully

3. **Frontend → TPRM Backend**:
   - Use existing `api.ts` service
   - Add new endpoints: `/validate-documents`, `/preview-sanitized`, `/approve-sanitized`, `/validate`, `/validate-status`, `/validation-findings`

### Testing Strategy

1. **Run unit tests** after each task completion
2. **Run integration tests** after each chunk completion
3. **Run E2E tests** before final deployment
4. **Use test coverage**: Ensure >80% coverage for critical services

### Deployment Considerations

1. **Development**:
   - Run LLM microservice on port 5003
   - Run Presidio subservice on port 5004
   - Use local file storage in `../uploads`
   - Set `NODE_ENV=development`

2. **Production**:
   - Configure AWS S3 or Azure Blob credentials
   - Set `NODE_ENV=production`
   - Use PM2 or Docker for process management
   - Enable health check monitoring
   - Set up log aggregation

3. **Environment Variables**:
   - All secrets in `.env` (never commit)
   - Use `.env.example` for documentation
   - Rotate LLM API keys regularly

### Performance Benchmarks

1. **Document sanitization**: <2 minutes for 50MB files
2. **Validation processing**: <10 minutes for 100 questions
3. **API response time**: <500ms for non-LLM endpoints
4. **LLM API latency**: <10s per validation request

### Cost Monitoring

1. Track token usage per validation
2. Calculate cost: tokens * $0.00003 (GPT-4 pricing example)
3. Set budget alerts at $100/day
4. Monitor cost per assessment (target: < $1.00)

---

**End of Implementation Plan**
