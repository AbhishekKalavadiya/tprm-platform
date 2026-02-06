# Data Models Documentation

This document provides a comprehensive overview of the data models used in the TPRM Platform. The architecture is multi-tenant, identifying models that live in the **Master Database** versus those in **Tenant Databases**.

## Table of Contents
- [Access Control](#access-control)
  - [User](#user-tenant-db)
- [Admin & Tenants](#admin--tenants)
  - [MasterTenant](#mastertenant-master-db)
  - [SystemConfig](#systemconfig-master-db)
  - [TenantConfig](#tenantconfig-tenant-db)
- [Vendor Management](#vendor-management)
  - [Vendor](#vendor-tenant-db)
- [Assessments](#assessments)
  - [Questionnaire](#questionnaire-tenant-db)
  - [Assessment](#assessment-tenant-db)
- [Continuous Monitoring](#continuous-monitoring)
  - [CMConnector](#cmconnector-master-db)
  - [CMFinding](#cmfinding-tenant-db)
- [Workflow Automation](#workflow-automation)
  - [AutomationRule](#automationrule-tenant-db)
- [Shared](#shared)
  - [AuditLog](#auditlog-tenant-db)

---

## Access Control

### User (Tenant DB)
Represents a user within a specific tenant.
- **Found in**: `src/modules/access_control/models/User.js`

```javascript
{
  name: String,               // Required, max 100 chars
  email: String,              // Required, Unique, Lowercase
  password: String,           // Hashed (bcrypt)
  role: String,               // Enum: ['Administrator', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner', 'Vendor', 'Risk Manager', 'Auditor']
  features: [String],         // Feature-based access control
  isActive: Boolean,          // Default: true
  vendorId: ObjectId,         // Link to Vendor profile (if role is Vendor)
  lastLogin: Date
}
```

---

## Admin & Tenants

### MasterTenant (Master DB)
Stores metadata for all tenants in the system.
- **Found in**: `src/modules/admin/models/MasterTenant.js`

```javascript
{
  name: String,               // Company Name
  slug: String,               // Unique identifier (used in DB name)
  databaseName: String,       // "tprm_[slug]"
  databaseUri: String,        // Connection string
  contactEmail: String,
  subscription: {
    plan: String,             // Enum: ['Free', 'Basic', 'Professional', 'Enterprise']
    maxUsers: Number,
    maxVendors: Number
  },
  modules: {
    tprmEnabled: Boolean,
    cmEnabled: Boolean,
    cmTier: String
  },
  isActive: Boolean
}
```

### SystemConfig (Master DB)
Global system-wide configurations (e.g., API Keys for integrations).
- **Found in**: `src/modules/admin/models/SystemConfig.js`

```javascript
{
  key: String,                // Unique key (e.g., 'CM_API_KEYS')
  value: Map<String>,         // Key-value pairs
  description: String
}
```

### TenantConfig (Tenant DB)
Configurations specific to a single tenant's environment.
- **Found in**: `src/modules/shared/models/TenantConfig.js`

```javascript
{
  scoringModels: [{
    name: String,
    type: String,             // 'Quantitative' or 'Qualitative'
    levels: [{ label: String, value: Number, color: String, minScore: Number, maxScore: Number }]
  }],
  riskFormulas: [{
    name: String,
    type: String,             // 'Weighted Average', 'Max Value', 'Sum', 'Custom'
    expression: String,       // Custom formula expression
    tokens: [Mixed],          // Visual builder tokens
    variables: [{ id: String, type: String }],
    ranges: [{ min: Number, max: Number, label: String, color: String }]
  }],
  emailSettings: {            // Added for Dynamic Mailing Agent
    host: String,
    port: Number,
    auth: { user: String, pass: String },
    fromEmail: String,
    enabled: Boolean
  }
}
```

---

## Vendor Management

### Vendor (Tenant DB)
The core entity representing a third-party vendor.
- **Found in**: `src/modules/vendors/models/Vendor.js`

```javascript
{
  name: String,
  contactName: String,
  contactEmail: String,
  industry: String,
  riskTier: String,           // 'Critical', 'High', 'Medium', 'Low'
  status: String,             // 'Onboarding', 'Inherent Assessment', 'Vendor In-Progress', 'Under Review', 'Completed', 'On Hold', 'Rejected', 'Offboarded'
  internalOwner: ObjectId,    // Ref: User
  contract: {
    startDate: Date,
    endDate: Date,
    value: Number,
    documentUrl: String
  },
  dataClassification: {
    handlesPersonalData: Boolean,
    handlesFinancialData: Boolean,
    dataTypes: [String]
  },
  riskScore: Number,          // Calculated 0-100
  scoringResults: Map,        // Component scores
  customAttributes: Map       // Dynamic fields
}
```

---

## Assessments

### Questionnaire (Tenant DB)
Template or instance of a set of questions.
- **Found in**: `src/modules/assessments/models/Questionnaire.js`

```javascript
{
  title: String,
  type: String,               // 'SIG Lite', 'ISO 27001', 'Custom', etc.
  questions: [{
    questionId: String,
    text: String,
    type: String,             // 'Yes/No', 'Single-Select', 'Text', etc.
    options: [{ value: String, score: Number }],
    weight: Number,
    conditionalLogic: Object
  }],
  scoringConfig: {
    modelId: String,
    formulaId: String
  },
  isTemplate: Boolean,        // true for reusable templates
  usageType: String           // 'Inherent', 'Vendor', 'Offboard'
}
```

### Assessment (Tenant DB)
A questionnaire assigned to a vendor.
- **Found in**: `src/modules/assessments/models/Assessment.js`

```javascript
{
  vendorId: ObjectId,         // Ref: Vendor
  questionnaireId: ObjectId,  // Ref: Questionnaire
  name: String,
  status: String,             // 'Draft', 'Sent', 'In Progress', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed'
  responses: [{
    questionId: String,
    answer: Mixed,
    score: Number,
    attachments: [Object]
  }],
  riskScore: Number,
  riskLevel: String,
  dueDate: Date,
  initiatedBy: ObjectId
}
```

---

## Continuous Monitoring

### CMConnector (Master DB)
Definitions of available monitoring integrations.
- **Found in**: `src/modules/integration/models/CMConnector.js`

```javascript
{
  connectorKey: String,       // Unique ID
  name: String,
  type: String,               // 'PULL_API', 'STREAM', 'SCRAPER', etc.
  authType: String,           // 'NONE', 'API_KEY', 'OAUTH2'
  supportedTiers: [String],
  status: String,             // 'DRAFT', 'ACTIVE', 'DISABLED'
  rateLimitPerMin: Number
}
```

### CMFinding (Tenant DB)
Security alerts or findings discovered for a vendor.
- **Found in**: `src/modules/monitoring/models/CMFinding.js`

```javascript
{
  vendorId: ObjectId,
  type: String,               // 'TECHNICAL', 'BREACH', 'NEWS_EVENT', etc.
  severity: String,           // 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'
  title: String,
  description: String,
  source: {
    sourceName: String,
    confidence: Number
  },
  scoreImpact: Number,
  status: String,             // 'OPEN', 'RESOLVED', 'SUPPRESSED'
  observedAt: Date
}
```

---

## Workflow Automation

### AutomationRule (Tenant DB)
Rules for automating system actions based on triggers.
- **Found in**: `src/modules/workflow/models/AutomationRule.js`

```javascript
{
  name: String,
  isActive: Boolean,
  trigger: {
    type: String,             // 'vendor_created', 'assessment_completed', etc.
    conditions: [{ field: String, operator: String, value: Mixed }],
    schedule: Object
  },
  actions: [{
    type: String,             // 'send_email', 'change_status', 'create_assessment', etc.
    config: Mixed
  }],
  runOnce: Boolean,
  cooldownMinutes: Number,
  lastExecuted: Date
}
```

---

## Shared

### AuditLog (Tenant DB)
Immutable record of system activities.
- **Found in**: `src/modules/shared/models/AuditLog.js`

```javascript
{
  userId: ObjectId,
  action: String,             // 'LOGIN', 'VENDOR_CREATE', 'ASSESSMENT_SUBMIT', etc.
  resourceType: String,       // 'User', 'Vendor', 'Assessment'
  resourceId: ObjectId,
  description: String,
  previousState: Mixed,
  newState: Mixed,
  ipAddress: String,
  isSuccess: Boolean
}
```
