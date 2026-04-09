# Risk Remediation System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Risk Remediation system from `docs/superpowers/specs/2026-04-02-risk-remediation-system-design.md`, adding only what does NOT already exist in the codebase. Existing Risk model, approval workflow, generic Notification model, email service, multer upload, AuditLog, and cron infrastructure are reused — this plan covers the delta only.

**Architecture:** Additive changes on top of existing `backend/src/modules/risks/` and `frontend/src/pages/RiskDetail.tsx`. New remediation workflow runs as a superset of the existing two-stage approval flow: after admin approves a risk, it enters the new "Awaiting Remediation Plan" state and follows the new state machine. Existing risks already past "Awaiting Vendor Response" keep using the old linear flow for backward compatibility. Business Manager is introduced as a new role with escalation-only permissions.

**Tech Stack:** Node.js / Express, Mongoose (per-tenant DB connections via factory pattern), React 18 + TypeScript, existing shadcn/ui components, node-cron, multer, nodemailer (all already installed).

---

## Scope Delta Summary

**Already exists (do NOT rebuild):**
- `Risk` model with two-stage approval, vendor response, validation, residual risk, status history
- Risk CRUD + approve/reject/respond/validate endpoints in `risks/routes/risk.routes.js`
- Generic `Notification` model, `NotificationBell` UI, email service, `TenantConfig.emailSettings`
- Multer upload infrastructure, AuditLog, node-cron patterns
- Permissions `risks_view`, `risks_manage`, `risks_approve`, `risks_respond`
- `RiskDetail.tsx` page skeleton with vendor response UI

**What this plan builds:**
1. **Phase 1** — Data model & permissions foundation (schema extensions, new models, new role, permission sync)
2. **Phase 2** — Remediation workflow service & routes (dual approval, override, escalation state machine)
3. **Phase 3** — Evidence upload, validation, access control
4. **Phase 4** — SLA engine, cron job, remediation notifications & email templates
5. **Phase 5** — Frontend components, pages, seed data

**Deferred (not in this plan):** S3 storage (local only), Redis/Bull queue, email frequency batching, auto-assignment of Business Manager, "Hold" state.

---

## File Structure

### New backend files
```
backend/src/modules/risks/
  models/
    RemediationTemplate.js           # Template catalog
    RemediationEvidence.js           # Uploaded evidence metadata
  services/
    remediation.service.js           # Plan submit/approve/reject/override/escalate/finalApprove
    evidence.service.js              # Upload, list, update, delete, validate
    slaConfig.service.js             # Deadline + reminder + escalation logic
    remediationTemplate.service.js   # Template CRUD + suggestions
    remediationNotification.service.js # Dispatch helpers for 11 notification types
  routes/
    remediation.routes.js            # /api/risks/:id/remediation-plan, /escalation
    evidence.routes.js               # /api/risks/:id/evidence
    remediationTemplate.routes.js    # /api/remediation-templates
    slaConfig.routes.js              # /api/admin/remediation-sla
  jobs/
    remediationSLACheck.js           # Daily cron: reminders + escalation
  templates/email/
    planReviewRequired.hbs
    planApproved.hbs
    planRejected.hbs
    slaReminder.hbs
    escalationBM.hbs
    escalationVendor.hbs
    evidenceUploaded.hbs
    validationRequested.hbs
    finalApprovalRequired.hbs
    riskResolved.hbs
    overrideUsed.hbs

backend/middleware/
  evidenceAccessControl.js           # Per-role evidence access rules

backend/seed/
  remediationTemplates.js            # 7 default templates + default SLA config

backend/tests/
  test-remediation-workflow.js       # E2E smoke test
```

### New frontend files
```
frontend/src/
  services/
    remediationApi.ts                # API client for remediation endpoints
  components/
    RiskRemediationTab.tsx           # Main remediation tab on RiskDetail
    RemediationPlanModal.tsx         # Create/submit plan modal
    ApprovalModals.tsx               # Plan review + final approval modals
    EvidenceGallery.tsx              # Grid of evidence with upload/validate/delete
    BusinessManagerSelect.tsx        # Dropdown for BM assignment
    SlaCountdown.tsx                 # Deadline countdown display
  pages/
    AdminSLAConfig.tsx               # Per-level SLA configuration page
    RemediationTemplates.tsx         # Template management page
```

### Modified files
```
backend/src/modules/risks/models/Risk.js            # +5 statuses, +remediation fields
backend/src/modules/access_control/models/User.js   # +Business Manager role, +notificationPreferences
backend/src/modules/shared/models/TenantConfig.js   # +remediationSLA subdoc
backend/src/modules/shared/models/Notification.js   # +11 enum values
backend/src/security/middleware/AuthGuard.js        # +risks_override_approve, +risks_escalate_manage, +BM role
backend/config/rolePermissions.js                    # Sync with AuthGuard, add BM
backend/server.js                                    # Register new routes, start SLA cron
frontend/src/context/AuthContext.tsx                 # Mirror AuthGuard permissions (per memory: must match)
frontend/src/pages/RiskDetail.tsx                    # Mount RiskRemediationTab
frontend/src/App.tsx                                 # /admin/sla-config, /remediation-templates routes
```

---

# Phase 1: Data Model & Permissions Foundation

## Task 1.1: Extend Risk model with remediation fields and statuses

**Files:**
- Modify: `backend/src/modules/risks/models/Risk.js:196-211` (status enum), schema body (add fields before soft delete block)

- [ ] **Step 1: Update status enum**

Replace the `currentStatus` block (lines ~196-211) with:

```javascript
currentStatus: {
    type: String,
    enum: [
        // Existing
        'Identified',
        'Under Assessment',
        'Awaiting Vendor Response',
        'In Remediation',
        'Pending Validation',
        'Resolved',
        'Accepted',
        'Closed',
        'Reopened',
        // NEW — remediation workflow states
        'Awaiting Remediation Plan',
        'Remediation Plan Review',
        'Remediation In Progress',
        'Escalated',
        'Awaiting Validation'
    ],
    default: 'Identified',
    index: true
},
```

- [ ] **Step 2: Add remediation fields to the schema**

Insert this block immediately before the `// Soft Delete` comment:

```javascript
// -------------------------------------------------------------------------
// Remediation Workflow (Phase 2 adds business logic)
// -------------------------------------------------------------------------
remediationStartDate: { type: Date, index: true },
remediationDeadline: { type: Date, index: true },
businessManagerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
},
slaConfig: {
    riskLevel: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'] },
    deadlineDays: { type: Number }
},
remediationPlanSteps: [{
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 2000 },
    estimatedEffort: { type: String, maxlength: 100 },
    responsibilities: [{ type: String, trim: true }]
}],
remediationTemplateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RemediationTemplate',
    default: null
},
approvalStages: {
    remediationPlan: {
        businessOwner: {
            approved: { type: Boolean, default: false },
            approvedAt: { type: Date },
            approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            comments: { type: String, maxlength: 2000 }
        },
        riskManager: {
            approved: { type: Boolean, default: false },
            approvedAt: { type: Date },
            approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            comments: { type: String, maxlength: 2000 }
        },
        overridden: {
            overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            overriddenAt: { type: Date },
            reason: { type: String, maxlength: 2000 }
        }
    },
    finalApproval: {
        businessOwner: {
            approved: { type: Boolean, default: false },
            approvedAt: { type: Date },
            approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            comments: { type: String, maxlength: 2000 }
        },
        riskManager: {
            approved: { type: Boolean, default: false },
            approvedAt: { type: Date },
            approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            comments: { type: String, maxlength: 2000 }
        },
        overridden: {
            overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            overriddenAt: { type: Date },
            reason: { type: String, maxlength: 2000 }
        }
    }
},
escalationHistory: [{
    escalatedAt: { type: Date, default: Date.now },
    reason: { type: String, maxlength: 500 },
    resolvedAt: { type: Date },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}],
remindersSent: [{
    daysBeforeDeadline: { type: Number },
    sentAt: { type: Date, default: Date.now }
}],
```

- [ ] **Step 3: Add indexes**

After the existing `RiskSchema.index(...)` calls (around line 280), add:

```javascript
RiskSchema.index({ remediationDeadline: 1, currentStatus: 1 });
RiskSchema.index({ businessManagerId: 1, currentStatus: 1 });
```

- [ ] **Step 4: Extend `findOpenRisksByVendor` static**

Update the status list in `findOpenRisksByVendor` (around line 372) to include the new states:

```javascript
RiskSchema.statics.findOpenRisksByVendor = function (vendorId) {
    return this.find({
        vendorId: vendorId,
        currentStatus: {
            $in: [
                'Identified', 'Under Assessment', 'Awaiting Vendor Response',
                'In Remediation', 'Pending Validation', 'Reopened',
                'Awaiting Remediation Plan', 'Remediation Plan Review',
                'Remediation In Progress', 'Escalated', 'Awaiting Validation'
            ]
        },
        isDeleted: false
    });
};
```

- [ ] **Step 5: Smoke-test the model loads**

Run:
```bash
cd backend && node -e "require('mongoose').connect('mongodb://localhost:27017/test').then(async (m) => { const Risk = require('./src/modules/risks/models/Risk')(m.connection); const r = new Risk({ riskId: 'TEST-1', title: 't', description: 'd', vendorId: new (require('mongoose').Types.ObjectId)(), riskTypeId: new (require('mongoose').Types.ObjectId)(), riskCategoryId: new (require('mongoose').Types.ObjectId)(), impact: 3, likelihood: 3, raisedBy: new (require('mongoose').Types.ObjectId)(), currentStatus: 'Awaiting Remediation Plan' }); const err = r.validateSync(); console.log(err ? 'FAIL: ' + err.message : 'PASS'); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });"
```

Expected: `PASS`

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/risks/models/Risk.js
git commit -m "feat(risk): add remediation workflow states and fields to Risk model"
```

---

## Task 1.2: Create RemediationTemplate model

**Files:**
- Create: `backend/src/modules/risks/models/RemediationTemplate.js`

- [ ] **Step 1: Write the model file**

```javascript
/**
 * =============================================================================
 * RemediationTemplate Model
 * =============================================================================
 * Reusable remediation templates for common risk types.
 */
const mongoose = require('mongoose');

const RemediationTemplateSchema = new mongoose.Schema({
    templateId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 1000 },

    riskTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'RiskType' },
    riskCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'RiskCategory' },
    applicableFrameworks: [{ type: String, trim: true }],
    riskLevels: [{ type: String, enum: ['Critical', 'High', 'Medium', 'Low'] }],

    remediationSteps: [{
        stepNumber: { type: Number, required: true },
        title: { type: String, required: true, maxlength: 200 },
        description: { type: String, required: true, maxlength: 2000 },
        estimatedEffort: { type: String, maxlength: 100 },
        responsibilities: [{ type: String, trim: true }]
    }],

    requiredEvidence: [{
        type: {
            type: String,
            required: true,
            enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
        },
        description: { type: String, required: true, maxlength: 500 },
        examples: [{ type: String, maxlength: 200 }]
    }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true, index: true },
    usageCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date }
}, { timestamps: true });

RiskTemplateIndexes: {
    RemediationTemplateSchema.index({ isActive: 1, riskTypeId: 1 });
    RemediationTemplateSchema.index({ riskCategoryId: 1 });
}

RemediationTemplateSchema.statics.generateTemplateId = async function () {
    const count = await this.countDocuments();
    return `RT-${String(count + 1).padStart(4, '0')}`;
};

const RemediationTemplateFactory = (connection) => {
    if (connection.models.RemediationTemplate) {
        return connection.models.RemediationTemplate;
    }
    return connection.model('RemediationTemplate', RemediationTemplateSchema);
};

RemediationTemplateFactory.schema = RemediationTemplateSchema;

module.exports = RemediationTemplateFactory;
```

Note: The labeled block `RiskTemplateIndexes:` is a syntactical mistake — use plain calls instead. Replace the labeled block with:

```javascript
RemediationTemplateSchema.index({ isActive: 1, riskTypeId: 1 });
RemediationTemplateSchema.index({ riskCategoryId: 1 });
```

- [ ] **Step 2: Verify model loads**

```bash
cd backend && node -e "const m = require('mongoose'); m.connect('mongodb://localhost:27017/test').then(async (x) => { const T = require('./src/modules/risks/models/RemediationTemplate')(x.connection); console.log(typeof T.generateTemplateId === 'function' ? 'PASS' : 'FAIL'); process.exit(0); });"
```

Expected: `PASS`

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/models/RemediationTemplate.js
git commit -m "feat(risk): add RemediationTemplate model"
```

---

## Task 1.3: Create RemediationEvidence model

**Files:**
- Create: `backend/src/modules/risks/models/RemediationEvidence.js`

- [ ] **Step 1: Write the model file**

```javascript
/**
 * =============================================================================
 * RemediationEvidence Model
 * =============================================================================
 * Stores metadata about files uploaded as remediation evidence.
 * Actual files live on disk (or S3 later) — fileUrl points to them.
 */
const mongoose = require('mongoose');

const RemediationEvidenceSchema = new mongoose.Schema({
    evidenceId: { type: String, required: true, unique: true, index: true },
    riskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Risk',
        required: true,
        index: true
    },

    evidenceType: {
        type: String,
        required: true,
        enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
    },
    fileName: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },

    description: { type: String, maxlength: 1000 },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    isValidated: { type: Boolean, default: false, index: true },
    validatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    validatedAt: { type: Date },
    validationNotes: { type: String, maxlength: 2000 },
    validationStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending',
        index: true
    },

    remediationStepIndex: { type: Number },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

RemediationEvidenceSchema.index({ riskId: 1, isDeleted: 1 });
RemediationEvidenceSchema.index({ uploadedBy: 1 });

RemediationEvidenceSchema.statics.generateEvidenceId = async function () {
    const year = new Date().getFullYear();
    const prefix = `EVD-${year}-`;
    const last = await this.findOne({ evidenceId: { $regex: `^${prefix}` } })
        .sort({ evidenceId: -1 }).lean();
    const next = last ? parseInt(last.evidenceId.split('-')[2], 10) + 1 : 1;
    return `${prefix}${String(next).padStart(5, '0')}`;
};

const RemediationEvidenceFactory = (connection) => {
    if (connection.models.RemediationEvidence) {
        return connection.models.RemediationEvidence;
    }
    return connection.model('RemediationEvidence', RemediationEvidenceSchema);
};

RemediationEvidenceFactory.schema = RemediationEvidenceSchema;

module.exports = RemediationEvidenceFactory;
```

- [ ] **Step 2: Smoke-test**

```bash
cd backend && node -e "const m = require('mongoose'); m.connect('mongodb://localhost:27017/test').then(async (x) => { const E = require('./src/modules/risks/models/RemediationEvidence')(x.connection); const id = await E.generateEvidenceId(); console.log(id.startsWith('EVD-') ? 'PASS ' + id : 'FAIL'); process.exit(0); });"
```

Expected: `PASS EVD-2026-00001`

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/models/RemediationEvidence.js
git commit -m "feat(risk): add RemediationEvidence model"
```

---

## Task 1.4: Add Business Manager role and notification preferences to User model

**Files:**
- Modify: `backend/src/modules/access_control/models/User.js:44-50` (role enum), after `features` field

- [ ] **Step 1: Update role enum**

Replace the `role` block with:

```javascript
role: {
    type: String,
    enum: {
        values: ['Administrator', 'Collaborator', 'Reviewer', 'Assessor', 'Business Owner', 'Vendor', 'Risk Manager', 'Auditor', 'Business Manager'],
        message: '{VALUE} is not a valid role'
    },
    default: 'Collaborator'
},
```

- [ ] **Step 2: Add notificationPreferences subdocument**

Insert after the `features` field:

```javascript
notificationPreferences: {
    email: {
        enabled: { type: Boolean, default: true },
        riskRemediation: { type: Boolean, default: true },
        slaReminders: { type: Boolean, default: true },
        escalation: { type: Boolean, default: true },
        evidence: { type: Boolean, default: true }
    },
    inApp: {
        enabled: { type: Boolean, default: true },
        riskRemediation: { type: Boolean, default: true },
        slaReminders: { type: Boolean, default: true },
        escalation: { type: Boolean, default: true },
        evidence: { type: Boolean, default: true }
    }
},
```

- [ ] **Step 3: Smoke-test role assignment**

```bash
cd backend && node -e "const m = require('mongoose'); m.connect('mongodb://localhost:27017/test').then(async (x) => { const U = require('./src/modules/access_control/models/User')(x.connection); const u = new U({ name: 'BM', email: 'bm@t.com', password: 'x'.repeat(10), role: 'Business Manager' }); const err = u.validateSync(); console.log(err ? 'FAIL: ' + err.message : 'PASS'); process.exit(0); });"
```

Expected: `PASS`

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/access_control/models/User.js
git commit -m "feat(auth): add Business Manager role and notification preferences"
```

---

## Task 1.5: Add remediationSLA subdoc to TenantConfig

**Files:**
- Modify: `backend/src/modules/shared/models/TenantConfig.js` (insert after `emailSettings` block, before closing `}`)

- [ ] **Step 1: Insert `remediationSLA` field**

Add this field to `TenantConfigSchema` just before the closing `}, { timestamps: true }`:

```javascript
// Remediation SLA configuration
remediationSLA: {
    escalationEnabled: { type: Boolean, default: true },
    critical: {
        responseDeadlineDays: { type: Number, default: 3 },
        reminderSchedule: [{
            daysBeforeDeadline: { type: Number, required: true },
            notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
            message: { type: String, maxlength: 500 }
        }],
        escalationEnabled: { type: Boolean, default: true }
    },
    high: {
        responseDeadlineDays: { type: Number, default: 7 },
        reminderSchedule: [{
            daysBeforeDeadline: { type: Number, required: true },
            notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
            message: { type: String, maxlength: 500 }
        }],
        escalationEnabled: { type: Boolean, default: true }
    },
    medium: {
        responseDeadlineDays: { type: Number, default: 14 },
        reminderSchedule: [{
            daysBeforeDeadline: { type: Number, required: true },
            notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
            message: { type: String, maxlength: 500 }
        }],
        escalationEnabled: { type: Boolean, default: true }
    },
    low: {
        responseDeadlineDays: { type: Number, default: 30 },
        reminderSchedule: [{
            daysBeforeDeadline: { type: Number, required: true },
            notificationType: { type: String, enum: ['email', 'in_app', 'both'], default: 'both' },
            message: { type: String, maxlength: 500 }
        }],
        escalationEnabled: { type: Boolean, default: true }
    },
    escalationNotificationType: {
        type: String,
        enum: ['email', 'in_app', 'both'],
        default: 'both'
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/shared/models/TenantConfig.js
git commit -m "feat(config): add remediationSLA to TenantConfig"
```

---

## Task 1.6: Extend Notification model enum with remediation types

**Files:**
- Modify: `backend/src/modules/shared/models/Notification.js:11-17`

- [ ] **Step 1: Expand the `type` enum**

Replace the enum array with:

```javascript
enum: [
    'ASSESSMENT_ASSIGNED', 'ASSESSMENT_SUBMITTED',
    'ASSESSMENT_APPROVED', 'ASSESSMENT_REJECTED', 'ASSESSMENT_REVIEW_NEEDED',
    'ASSESSMENT_PENDING_APPROVAL', 'ASSESSMENT_APPROVED_CONDITIONAL',
    'VENDOR_APPROVED', 'VENDOR_REJECTED', 'VENDOR_APPROVED_CONDITIONAL',
    'SYSTEM',
    // Remediation notifications
    'REMEDIATION_PLAN_APPROVAL_REQUIRED',
    'REMEDIATION_PLAN_APPROVED',
    'REMEDIATION_PLAN_REJECTED',
    'REMEDIATION_SLA_REMINDER',
    'REMEDIATION_ESCALATION_BM',
    'REMEDIATION_ESCALATION_VENDOR',
    'REMEDIATION_EVIDENCE_UPLOADED',
    'REMEDIATION_VALIDATION_REQUESTED',
    'REMEDIATION_FINAL_APPROVAL_REQUIRED',
    'REMEDIATION_RISK_RESOLVED',
    'REMEDIATION_OVERRIDE_USED'
],
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/shared/models/Notification.js
git commit -m "feat(notifications): add 11 remediation notification types"
```

---

## Task 1.7: Add new permissions and Business Manager role to AuthGuard

**Files:**
- Modify: `backend/src/security/middleware/AuthGuard.js` (around line 150)

- [ ] **Step 1: Add new permissions to the permission map**

Find the `risks_*` block and update to:

```javascript
// Risk Management
'risks_view': ['Administrator', 'Risk Manager', 'Assessor', 'Business Owner', 'Auditor', 'Vendor', 'Reviewer', 'Business Manager'],
'risks_manage': ['Administrator', 'Risk Manager', 'Assessor'],
'risks_approve': ['Administrator', 'Risk Manager', 'Business Owner'],
'risks_respond': ['Vendor'],
'risks_override_approve': ['Administrator', 'Risk Manager'],
'risks_escalate_manage': ['Administrator', 'Business Manager'],
```

**Rationale:**
- `risks_approve` now includes BO because BO is one of the two dual-approvers for remediation plans and final approval.
- `risks_override_approve` = ability to bypass dual-approval with justification.
- `risks_escalate_manage` = Business Manager intervention on escalated risks; Admins retain access.

- [ ] **Step 2: Smoke-test via tenant login**

Start the backend: `cd backend && npm run dev` (in another terminal).

Then:
```bash
curl -s -X POST http://localhost:5002/api/auth/login -H "Content-Type: application/json" -d '{"email":"admin@acme.com","password":"password123"}' | head -c 200
```

Expected: A JSON response with a token (not a 500 error).

- [ ] **Step 3: Commit**

```bash
git add backend/src/security/middleware/AuthGuard.js
git commit -m "feat(auth): add risks_override_approve and risks_escalate_manage permissions"
```

---

## Task 1.8: Sync rolePermissions.js with AuthGuard.js

**Per the memory note `permissions_augment_model.md`:** Feature flags augment role defaults; `AuthGuard.RequirePermission` and `AuthContext.hasPermission` must mirror each other. `rolePermissions.js` is the backend mirror — it must match.

**Files:**
- Modify: `backend/config/rolePermissions.js`

- [ ] **Step 1: Rewrite file to include all risks_* permissions and Business Manager**

```javascript
// backend/config/rolePermissions.js
/**
 * Default permissions for each role. MUST mirror AuthGuard.js permission map
 * and frontend AuthContext.tsx rolePermissions. See memory:
 * permissions_augment_model.md.
 */
module.exports = {
    Administrator: [
        'dashboard_view',
        'vendors_manage', 'vendors_view',
        'assessments_manage', 'assessments_view',
        'questionnaires_manage',
        'users_manage',
        'reports_view',
        'settings_manage',
        'risks_view', 'risks_manage', 'risks_approve',
        'risks_override_approve', 'risks_escalate_manage'
    ],
    'Risk Manager': [
        'dashboard_view',
        'vendors_manage', 'vendors_view',
        'assessments_manage', 'assessments_view',
        'reports_view',
        'questionnaires_manage',
        'users_manage',
        'risks_view', 'risks_manage', 'risks_approve', 'risks_override_approve'
    ],
    'Business Manager': [
        'dashboard_view',
        'vendors_view',
        'risks_view', 'risks_escalate_manage'
    ],
    Reviewer: ['dashboard_view', 'assessments_view', 'vendors_view', 'risks_view'],
    Collaborator: ['dashboard_view', 'assessments_view'],
    'Business Owner': [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'risks_view', 'risks_approve'
    ],
    Assessor: [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'risks_view', 'risks_manage'
    ],
    Vendor: ['dashboard_view', 'assessments_view', 'risks_view', 'risks_respond'],
    Auditor: [
        'dashboard_view', 'vendors_view', 'assessments_view', 'reports_view', 'risks_view'
    ]
};
```

- [ ] **Step 2: Commit**

```bash
git add backend/config/rolePermissions.js
git commit -m "feat(auth): sync rolePermissions with AuthGuard and add Business Manager"
```

---

## Task 1.9: Mirror permissions in frontend AuthContext

**Files:**
- Modify: `frontend/src/context/AuthContext.tsx` (around line 120-134)

- [ ] **Step 1: Update the rolePermissions map**

Locate the `rolePermissions` object inside `hasPermission` and update the Administrator, Risk Manager, Business Owner, and add Business Manager + new perms. Replace the relevant entries:

```typescript
const rolePermissions: Record<string, string[]> = {
    'Administrator': [
        'dashboard_view', 'vendors_manage', 'vendors_view', 'assessments_manage',
        'assessments_view', 'questionnaires_manage', 'questionnaires_view',
        'users_manage', 'reports_view', 'settings_manage', 'audit_view',
        'cm_manage', 'cm_view',
        'risks_view', 'risks_manage', 'risks_approve',
        'risks_override_approve', 'risks_escalate_manage'
    ],
    'Risk Manager': [
        'dashboard_view', 'vendors_manage', 'vendors_view', 'assessments_manage',
        'assessments_view', 'questionnaires_view', 'reports_view', 'users_manage',
        'risks_view', 'risks_manage', 'risks_approve', 'risks_override_approve'
    ],
    'Business Manager': [
        'dashboard_view', 'vendors_view',
        'risks_view', 'risks_escalate_manage'
    ],
    'Reviewer': ['dashboard_view', 'assessments_view', 'vendors_view', 'questionnaires_view', 'risks_view'],
    'Business Owner': [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'questionnaires_view', 'risks_view', 'risks_approve'
    ],
    'Assessor': [
        'dashboard_view', 'vendors_view', 'assessments_view', 'assessments_manage',
        'questionnaires_view', 'risks_view', 'risks_manage'
    ],
    'Vendor': ['dashboard_view', 'assessments_view', 'questionnaires_view', 'risks_view', 'risks_respond'],
    'Auditor': ['dashboard_view', 'vendors_view', 'assessments_view', 'reports_view', 'audit_view', 'cm_view', 'questionnaires_view', 'risks_view']
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/context/AuthContext.tsx
git commit -m "feat(auth): mirror new risks permissions in frontend AuthContext"
```

---

# Phase 2: Remediation Workflow Backend

## Task 2.1: Create remediation.service.js skeleton with state transitions

**Files:**
- Create: `backend/src/modules/risks/services/remediation.service.js`

- [ ] **Step 1: Write the service file**

```javascript
/**
 * =============================================================================
 * Remediation Service
 * =============================================================================
 * Business logic for the risk remediation workflow:
 *   Awaiting Remediation Plan → Remediation Plan Review → Remediation In Progress
 *   → (Escalated) → Awaiting Validation → Pending Validation → Resolved
 *
 * Dual approval enforced at plan stage and final stage.
 * Override available with justification (min 50 chars) for risks_override_approve holders.
 */

class RemediationService {
    constructor(db) {
        this.db = db;
        this.Risk = db.models.Risk || require('../models/Risk')(db);
        this.RiskStatusHistory = db.models.RiskStatusHistory || require('../models/RiskStatusHistory')(db);
        this.RemediationTemplate = db.models.RemediationTemplate || require('../models/RemediationTemplate')(db);
        this.TenantConfig = db.models.TenantConfig || require('../../shared/models/TenantConfig')(db);
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    async _appendHistory(riskId, fromStatus, toStatus, user, reason, changeType = 'status_change') {
        const h = new this.RiskStatusHistory({
            riskId,
            fromStatus,
            toStatus,
            changedBy: user._id,
            reason,
            changeType
        });
        await h.save();
    }

    async _getSLAConfig(riskLevel) {
        const config = await this.TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config || !config.remediationSLA) {
            // fallback defaults
            const fallback = { Critical: 3, High: 7, Medium: 14, Low: 30 };
            return { deadlineDays: fallback[riskLevel] || 14, levelConfig: null };
        }
        const levelKey = riskLevel.toLowerCase();
        const levelConfig = config.remediationSLA[levelKey];
        return {
            deadlineDays: levelConfig?.responseDeadlineDays || 14,
            levelConfig,
            escalationEnabled: config.remediationSLA.escalationEnabled && levelConfig?.escalationEnabled
        };
    }

    _assertState(risk, allowed) {
        if (!allowed.includes(risk.currentStatus)) {
            const err = new Error(`INVALID_STATE_TRANSITION: current="${risk.currentStatus}", allowed=[${allowed.join(', ')}]`);
            err.code = 'INVALID_STATE_TRANSITION';
            throw err;
        }
    }

    // -----------------------------------------------------------------------
    // Plan creation & dual approval
    // -----------------------------------------------------------------------

    /**
     * Risk Manager / Assessor / Admin submits a remediation plan.
     * Valid from: 'Awaiting Remediation Plan' or 'Identified' (post admin-approval).
     * Target state: 'Remediation Plan Review'.
     */
    async submitPlan(riskId, user, planData) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }

        this._assertState(risk, ['Awaiting Remediation Plan', 'Identified', 'Awaiting Vendor Response']);

        const { templateId, steps, businessManagerId, requiredEvidence } = planData;

        if (!steps || !Array.isArray(steps) || steps.length === 0) {
            const e = new Error('VALIDATION_FAILED: at least one remediation step is required');
            e.code = 'VALIDATION_FAILED';
            throw e;
        }

        risk.remediationTemplateId = templateId || null;
        risk.remediationPlanSteps = steps.map((s, i) => ({
            stepNumber: s.stepNumber || i + 1,
            title: s.title,
            description: s.description,
            estimatedEffort: s.estimatedEffort,
            responsibilities: s.responsibilities || []
        }));
        if (businessManagerId) risk.businessManagerId = businessManagerId;

        const previousStatus = risk.currentStatus;
        risk.currentStatus = 'Remediation Plan Review';

        // Reset approval stage
        risk.approvalStages = risk.approvalStages || {};
        risk.approvalStages.remediationPlan = {
            businessOwner: { approved: false },
            riskManager: { approved: false }
        };

        await risk.save();
        await this._appendHistory(riskId, previousStatus, 'Remediation Plan Review', user, 'Remediation plan submitted for dual approval');

        // Increment template usage
        if (templateId) {
            await this.RemediationTemplate.findByIdAndUpdate(templateId, {
                $inc: { usageCount: 1 },
                lastUsedAt: new Date()
            });
        }

        return risk;
    }

    /**
     * Business Owner or Risk Manager approves the plan.
     * Once BOTH approve, state transitions to 'Remediation In Progress' and SLA timer starts.
     */
    async approvePlan(riskId, user, comments) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Remediation Plan Review']);

        const stage = risk.approvalStages.remediationPlan;
        const now = new Date();

        if (user.role === 'Business Owner' || user.role === 'Administrator') {
            stage.businessOwner = { approved: true, approvedAt: now, approvedBy: user._id, comments };
        }
        if (user.role === 'Risk Manager' || user.role === 'Administrator') {
            stage.riskManager = { approved: true, approvedAt: now, approvedBy: user._id, comments };
        }

        // If both approved → advance
        if (stage.businessOwner.approved && stage.riskManager.approved) {
            await this._startRemediation(risk, user);
        } else {
            await risk.save();
            await this._appendHistory(riskId, 'Remediation Plan Review', 'Remediation Plan Review', user, `Plan partially approved by ${user.role}`, 'approval_change');
        }

        return risk;
    }

    /**
     * Override dual approval (requires risks_override_approve + reason ≥ 50 chars).
     */
    async overridePlanApproval(riskId, user, reason) {
        if (!reason || reason.length < 50) {
            const e = new Error('APPROVAL_OVERRIDE_REJECTED: reason must be at least 50 characters');
            e.code = 'APPROVAL_OVERRIDE_REJECTED';
            throw e;
        }
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Remediation Plan Review']);

        risk.approvalStages.remediationPlan.overridden = {
            overriddenBy: user._id,
            overriddenAt: new Date(),
            reason
        };

        await this._startRemediation(risk, user, `Override: ${reason.slice(0, 200)}`);
        return risk;
    }

    /**
     * Reject plan → back to 'Awaiting Remediation Plan'.
     */
    async rejectPlan(riskId, user, reason) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Remediation Plan Review']);

        const previous = risk.currentStatus;
        risk.currentStatus = 'Awaiting Remediation Plan';
        risk.approvalStages.remediationPlan = {
            businessOwner: { approved: false },
            riskManager: { approved: false }
        };
        await risk.save();
        await this._appendHistory(riskId, previous, 'Awaiting Remediation Plan', user, `Plan rejected: ${reason}`, 'rejection');
        return risk;
    }

    /**
     * Internal: transition to Remediation In Progress, set SLA deadline.
     */
    async _startRemediation(risk, user, extraReason = '') {
        const sla = await this._getSLAConfig(risk.riskLevel);
        const startDate = new Date();
        const deadline = new Date(startDate);
        deadline.setDate(deadline.getDate() + sla.deadlineDays);

        risk.remediationStartDate = startDate;
        risk.remediationDeadline = deadline;
        risk.slaConfig = {
            riskLevel: risk.riskLevel,
            deadlineDays: sla.deadlineDays
        };
        const previous = risk.currentStatus;
        risk.currentStatus = 'Remediation In Progress';
        await risk.save();
        await this._appendHistory(
            risk._id,
            previous,
            'Remediation In Progress',
            user,
            `Plan approved. SLA deadline set to ${deadline.toISOString()}. ${extraReason}`,
            'approval_change'
        );
    }

    // -----------------------------------------------------------------------
    // Escalation
    // -----------------------------------------------------------------------

    async escalateRisk(risk, reason = 'SLA deadline exceeded') {
        const previous = risk.currentStatus;
        risk.currentStatus = 'Escalated';
        risk.escalationHistory = risk.escalationHistory || [];
        risk.escalationHistory.push({ escalatedAt: new Date(), reason });
        await risk.save();

        const sysUser = { _id: null, role: 'System' };
        await this._appendHistory(risk._id, previous, 'Escalated', sysUser, reason, 'escalation');
        return risk;
    }

    /**
     * Business Manager approves continuation after escalation.
     * Optionally extends deadline.
     */
    async escalationApprove(riskId, user, extendDays = 0) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Escalated']);

        if (extendDays > 0) {
            const d = new Date(risk.remediationDeadline);
            d.setDate(d.getDate() + extendDays);
            risk.remediationDeadline = d;
        }

        const openEscalation = risk.escalationHistory?.find(e => !e.resolvedAt);
        if (openEscalation) {
            openEscalation.resolvedAt = new Date();
            openEscalation.resolvedBy = user._id;
        }

        const previous = risk.currentStatus;
        risk.currentStatus = 'Remediation In Progress';
        await risk.save();
        await this._appendHistory(
            riskId, previous, 'Remediation In Progress',
            user,
            `Escalation resolved by ${user.role}${extendDays ? ` (deadline extended ${extendDays}d)` : ''}`,
            'status_change'
        );
        return risk;
    }

    async escalationReject(riskId, user, reason) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Escalated']);

        const previous = risk.currentStatus;
        risk.currentStatus = 'Awaiting Remediation Plan';
        await risk.save();
        await this._appendHistory(riskId, previous, 'Awaiting Remediation Plan', user, `Escalation rejected: ${reason}`, 'rejection');
        return risk;
    }

    // -----------------------------------------------------------------------
    // Validation & final approval
    // -----------------------------------------------------------------------

    /**
     * Vendor marks evidence complete → Awaiting Validation.
     */
    async markReadyForValidation(riskId, user) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Remediation In Progress', 'Escalated']);

        const previous = risk.currentStatus;
        risk.currentStatus = 'Awaiting Validation';
        await risk.save();
        await this._appendHistory(riskId, previous, 'Awaiting Validation', user, 'Vendor submitted evidence for validation');
        return risk;
    }

    /**
     * Admin/RM validates evidence → Pending Validation (awaits final dual approval).
     */
    async validateEvidence(riskId, user, notes) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Awaiting Validation']);

        const previous = risk.currentStatus;
        risk.currentStatus = 'Pending Validation';
        risk.validation = {
            isValidated: true,
            validationNotes: notes,
            validatedAt: new Date(),
            validatedBy: user._id
        };
        risk.approvalStages.finalApproval = {
            businessOwner: { approved: false },
            riskManager: { approved: false }
        };
        await risk.save();
        await this._appendHistory(riskId, previous, 'Pending Validation', user, `Evidence validated by ${user.role}`, 'validation');
        return risk;
    }

    /**
     * Reject validation → Remediation In Progress (vendor must submit more evidence).
     */
    async rejectValidation(riskId, user, reason) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Awaiting Validation']);

        const previous = risk.currentStatus;
        risk.currentStatus = 'Remediation In Progress';
        await risk.save();
        await this._appendHistory(riskId, previous, 'Remediation In Progress', user, `Validation rejected: ${reason}`, 'rejection');
        return risk;
    }

    /**
     * BO + RM dual approval of validated evidence → Resolved.
     */
    async finalApprove(riskId, user, comments) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Pending Validation']);

        const stage = risk.approvalStages.finalApproval;
        const now = new Date();

        if (user.role === 'Business Owner' || user.role === 'Administrator') {
            stage.businessOwner = { approved: true, approvedAt: now, approvedBy: user._id, comments };
        }
        if (user.role === 'Risk Manager' || user.role === 'Administrator') {
            stage.riskManager = { approved: true, approvedAt: now, approvedBy: user._id, comments };
        }

        if (stage.businessOwner.approved && stage.riskManager.approved) {
            const previous = risk.currentStatus;
            risk.currentStatus = 'Resolved';
            risk.closedDate = new Date();
            await risk.save();
            await this._appendHistory(riskId, previous, 'Resolved', user, 'Risk resolved — both approvers signed off', 'validation');
        } else {
            await risk.save();
            await this._appendHistory(riskId, 'Pending Validation', 'Pending Validation', user, `Final approval partially complete by ${user.role}`, 'approval_change');
        }

        return risk;
    }

    async overrideFinalApproval(riskId, user, reason) {
        if (!reason || reason.length < 50) {
            const e = new Error('APPROVAL_OVERRIDE_REJECTED'); e.code = 'APPROVAL_OVERRIDE_REJECTED'; throw e;
        }
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        this._assertState(risk, ['Pending Validation']);

        risk.approvalStages.finalApproval.overridden = {
            overriddenBy: user._id,
            overriddenAt: new Date(),
            reason
        };

        const previous = risk.currentStatus;
        risk.currentStatus = 'Resolved';
        risk.closedDate = new Date();
        await risk.save();
        await this._appendHistory(riskId, previous, 'Resolved', user, `Final approval overridden: ${reason.slice(0,200)}`, 'approval_change');
        return risk;
    }

    // -----------------------------------------------------------------------
    // Business Manager assignment
    // -----------------------------------------------------------------------

    async assignBusinessManager(riskId, user, businessManagerId) {
        const risk = await this.Risk.findById(riskId);
        if (!risk) { const e = new Error('RISK_NOT_FOUND'); e.code = 'RISK_NOT_FOUND'; throw e; }
        risk.businessManagerId = businessManagerId;
        await risk.save();
        await this._appendHistory(riskId, risk.currentStatus, risk.currentStatus, user, `Business Manager assigned`, 'status_change');
        return risk;
    }
}

module.exports = RemediationService;
```

- [ ] **Step 2: Syntax check**

```bash
cd backend && node -c src/modules/risks/services/remediation.service.js && echo PASS
```

Expected: `PASS`

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/services/remediation.service.js
git commit -m "feat(risk): add remediation service with dual-approval workflow"
```

---

## Task 2.2: Create remediation.routes.js (plan + escalation endpoints)

**Files:**
- Create: `backend/src/modules/risks/routes/remediation.routes.js`

- [ ] **Step 1: Write the routes file**

```javascript
/**
 * =============================================================================
 * Remediation Workflow Routes
 * =============================================================================
 * Mounted at /api/risks/:riskId (nested inside risk routes as merge param).
 */
const express = require('express');
const router = express.Router({ mergeParams: true });
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const RemediationService = require('../services/remediation.service');
const RemediationNotificationService = require('../services/remediationNotification.service');
const { getTenantDB } = require('../../../../middleware/tenantDb');

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[remediation]', err);
    const status = err.code === 'RISK_NOT_FOUND' ? 404
        : err.code === 'INVALID_STATE_TRANSITION' ? 400
        : err.code === 'APPROVAL_OVERRIDE_REJECTED' ? 400
        : err.code === 'VALIDATION_FAILED' ? 400
        : 500;
    res.status(status).json({
        success: false,
        error: { code: err.code || 'INTERNAL', message: err.message }
    });
});

// POST /api/risks/:riskId/remediation-plan
router.post('/remediation-plan',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.submitPlan(req.params.riskId, req.user, req.body);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyPlanApprovalRequired(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/approve
router.post('/remediation-plan/approve',
    AuthGuard.RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.approvePlan(req.params.riskId, req.user, req.body.comments);

        if (risk.currentStatus === 'Remediation In Progress') {
            const notifSvc = new RemediationNotificationService(db);
            await notifSvc.notifyPlanApproved(risk);
        }
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/approve-override
router.post('/remediation-plan/approve-override',
    AuthGuard.RequirePermission('risks_override_approve'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.overridePlanApproval(req.params.riskId, req.user, req.body.reason);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyOverrideUsed(risk, req.user, 'plan', req.body.reason);
        await notifSvc.notifyPlanApproved(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/reject
router.post('/remediation-plan/reject',
    AuthGuard.RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.rejectPlan(req.params.riskId, req.user, req.body.reason);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyPlanRejected(risk, req.body.reason);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/ready-for-validation
router.post('/remediation/ready-for-validation',
    AuthGuard.RequirePermission('risks_respond'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.markReadyForValidation(req.params.riskId, req.user);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyValidationRequested(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/validate
router.post('/remediation/validate',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.validateEvidence(req.params.riskId, req.user, req.body.notes);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyFinalApprovalRequired(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/validate/reject
router.post('/remediation/validate/reject',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.rejectValidation(req.params.riskId, req.user, req.body.reason);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/final-approve
router.post('/remediation/final-approve',
    AuthGuard.RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.finalApprove(req.params.riskId, req.user, req.body.comments);

        if (risk.currentStatus === 'Resolved') {
            const notifSvc = new RemediationNotificationService(db);
            await notifSvc.notifyRiskResolved(risk);
        }
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/final-approve-override
router.post('/remediation/final-approve-override',
    AuthGuard.RequirePermission('risks_override_approve'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.overrideFinalApproval(req.params.riskId, req.user, req.body.reason);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyOverrideUsed(risk, req.user, 'final', req.body.reason);
        await notifSvc.notifyRiskResolved(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/escalation/approve
router.post('/escalation/approve',
    AuthGuard.RequirePermission('risks_escalate_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.escalationApprove(req.params.riskId, req.user, req.body.extendDays || 0);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/escalation/reject
router.post('/escalation/reject',
    AuthGuard.RequirePermission('risks_escalate_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.escalationReject(req.params.riskId, req.user, req.body.reason);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/assign-business-manager
router.post('/assign-business-manager',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new RemediationService(db);
        const risk = await svc.assignBusinessManager(req.params.riskId, req.user, req.body.businessManagerId);
        res.json({ success: true, data: risk });
    })
);

module.exports = router;
```

- [ ] **Step 2: Mount in risk.routes.js**

Open `backend/src/modules/risks/routes/risk.routes.js` and near the top (after other route imports) add:

```javascript
const remediationRoutes = require('./remediation.routes');
```

Then at the bottom, before `module.exports = router;`, add:

```javascript
router.use('/:riskId', remediationRoutes);
```

- [ ] **Step 3: Syntax check**

```bash
cd backend && node -c src/modules/risks/routes/remediation.routes.js && node -c src/modules/risks/routes/risk.routes.js && echo PASS
```

Expected: `PASS`

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/risks/routes/remediation.routes.js backend/src/modules/risks/routes/risk.routes.js
git commit -m "feat(risk): add remediation workflow routes"
```

---

# Phase 3: Evidence Upload & Validation

## Task 3.1: Evidence access control middleware

**Files:**
- Create: `backend/middleware/evidenceAccessControl.js`

- [ ] **Step 1: Write middleware**

```javascript
/**
 * =============================================================================
 * Evidence Access Control Middleware
 * =============================================================================
 * Vendor: own uploads only
 * Business Owner: all evidence on risks they own
 * Admin / Risk Manager: all evidence
 * Business Manager: read-only, escalated risks only
 * Auditor: read-only
 */
module.exports = async function checkEvidenceAccess(req, res, next) {
    try {
        const db = req.tenantDb;
        const RemediationEvidence = db.models.RemediationEvidence
            || require('../src/modules/risks/models/RemediationEvidence')(db);
        const Risk = db.models.Risk
            || require('../src/modules/risks/models/Risk')(db);

        const evidenceId = req.params.evidenceId;
        if (!evidenceId) return next();

        const evidence = await RemediationEvidence.findById(evidenceId);
        if (!evidence) {
            return res.status(404).json({ success: false, error: { code: 'EVIDENCE_NOT_FOUND', message: 'Evidence not found' } });
        }
        const risk = await Risk.findById(evidence.riskId);
        if (!risk) {
            return res.status(404).json({ success: false, error: { code: 'RISK_NOT_FOUND', message: 'Risk not found' } });
        }

        const user = req.user;
        const isWrite = ['POST', 'PUT', 'DELETE'].includes(req.method);

        if (user.role === 'Vendor') {
            if (evidence.uploadedBy.toString() !== user._id.toString()) {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Vendor can only access own uploads' } });
            }
        } else if (user.role === 'Business Manager') {
            if (isWrite || risk.currentStatus !== 'Escalated') {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Business Manager read-only on escalated risks' } });
            }
        } else if (user.role === 'Auditor') {
            if (isWrite) {
                return res.status(403).json({ success: false, error: { code: 'PERMISSION_DENIED', message: 'Auditor is read-only' } });
            }
        }
        // Admin, Risk Manager, Business Owner, Assessor pass through

        req.evidence = evidence;
        req.risk = risk;
        next();
    } catch (err) {
        console.error('[evidenceAccessControl]', err);
        res.status(500).json({ success: false, error: { code: 'INTERNAL', message: err.message } });
    }
};
```

- [ ] **Step 2: Commit**

```bash
git add backend/middleware/evidenceAccessControl.js
git commit -m "feat(risk): add evidence access control middleware"
```

---

## Task 3.2: Evidence service

**Files:**
- Create: `backend/src/modules/risks/services/evidence.service.js`

- [ ] **Step 1: Write the service**

```javascript
/**
 * Evidence service — upload, list, update, delete, validate.
 * Files stored on local disk under backend/uploads/tenants/{tenantId}/risks/{riskId}/.
 * fileUrl stored is the relative public URL served by express.static.
 */
const fs = require('fs');
const path = require('path');

const TOTAL_CAP_PER_RISK = 100 * 1024 * 1024; // 100MB
const PER_FILE_CAP = 25 * 1024 * 1024;        // 25MB

const ALLOWED_MIME = new Set([
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain', 'application/json',
    'text/xml', 'application/xml',
    'text/yaml', 'application/yaml',
    'application/x-x509-ca-cert', 'application/pkix-cert'
]);

class EvidenceService {
    constructor(db, tenantId) {
        this.db = db;
        this.tenantId = tenantId;
        this.RemediationEvidence = db.models.RemediationEvidence || require('../models/RemediationEvidence')(db);
        this.Risk = db.models.Risk || require('../models/Risk')(db);
    }

    _uploadRoot(riskId) {
        return path.join(__dirname, '../../../../uploads', 'tenants', String(this.tenantId), 'risks', String(riskId));
    }

    async list(riskId) {
        return this.RemediationEvidence
            .find({ riskId, isDeleted: false })
            .populate('uploadedBy', 'name email role')
            .populate('validatedBy', 'name email role')
            .sort({ createdAt: -1 });
    }

    async _totalSize(riskId) {
        const agg = await this.RemediationEvidence.aggregate([
            { $match: { riskId: require('mongoose').Types.ObjectId.createFromHexString(String(riskId)), isDeleted: false } },
            { $group: { _id: null, total: { $sum: '$fileSize' } } }
        ]);
        return agg[0]?.total || 0;
    }

    async upload(riskId, file, user, metadata) {
        if (!file) { const e = new Error('VALIDATION_FAILED: file required'); e.code = 'VALIDATION_FAILED'; throw e; }
        if (file.size > PER_FILE_CAP) { const e = new Error('FILE_TOO_LARGE: per-file limit 25MB'); e.code = 'FILE_TOO_LARGE'; throw e; }
        if (!ALLOWED_MIME.has(file.mimetype)) { const e = new Error(`INVALID_FILE_TYPE: ${file.mimetype}`); e.code = 'INVALID_FILE_TYPE'; throw e; }

        const total = await this._totalSize(riskId);
        if (total + file.size > TOTAL_CAP_PER_RISK) {
            const e = new Error('FILE_TOO_LARGE: per-risk 100MB cap reached'); e.code = 'FILE_TOO_LARGE'; throw e;
        }

        const dir = this._uploadRoot(riskId);
        fs.mkdirSync(dir, { recursive: true });
        const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const absPath = path.join(dir, safeName);
        fs.writeFileSync(absPath, file.buffer);

        const fileUrl = `/uploads/tenants/${this.tenantId}/risks/${riskId}/${safeName}`;
        const evidenceId = await this.RemediationEvidence.generateEvidenceId();

        const evidence = new this.RemediationEvidence({
            evidenceId,
            riskId,
            evidenceType: metadata.evidenceType || 'other',
            fileName: file.originalname,
            fileUrl,
            fileSize: file.size,
            mimeType: file.mimetype,
            description: metadata.description || '',
            uploadedBy: user._id,
            remediationStepIndex: metadata.stepIndex
        });
        await evidence.save();
        return evidence;
    }

    async updateMetadata(evidenceId, user, updates) {
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        if (updates.description !== undefined) evidence.description = updates.description;
        if (updates.evidenceType) evidence.evidenceType = updates.evidenceType;
        await evidence.save();
        return evidence;
    }

    async softDelete(evidenceId, user) {
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        evidence.isDeleted = true;
        evidence.deletedAt = new Date();
        evidence.deletedBy = user._id;
        await evidence.save();
        return evidence;
    }

    async validate(evidenceId, user, { status, notes }) {
        if (!['approved', 'rejected'].includes(status)) {
            const e = new Error('VALIDATION_FAILED: status must be approved|rejected'); e.code = 'VALIDATION_FAILED'; throw e;
        }
        const evidence = await this.RemediationEvidence.findById(evidenceId);
        if (!evidence || evidence.isDeleted) {
            const e = new Error('EVIDENCE_NOT_FOUND'); e.code = 'EVIDENCE_NOT_FOUND'; throw e;
        }
        evidence.isValidated = status === 'approved';
        evidence.validationStatus = status;
        evidence.validatedBy = user._id;
        evidence.validatedAt = new Date();
        evidence.validationNotes = notes;
        await evidence.save();
        return evidence;
    }
}

module.exports = EvidenceService;
```

- [ ] **Step 2: Syntax check**

```bash
cd backend && node -c src/modules/risks/services/evidence.service.js && echo PASS
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/services/evidence.service.js
git commit -m "feat(risk): add evidence service with size/type limits"
```

---

## Task 3.3: Evidence routes with multer

**Files:**
- Create: `backend/src/modules/risks/routes/evidence.routes.js`

- [ ] **Step 1: Write routes**

```javascript
const express = require('express');
const multer = require('multer');
const router = express.Router({ mergeParams: true });
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const EvidenceService = require('../services/evidence.service');
const RemediationNotificationService = require('../services/remediationNotification.service');
const checkEvidenceAccess = require('../../../../middleware/evidenceAccessControl');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 }
});

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[evidence]', err);
    const statusMap = {
        EVIDENCE_NOT_FOUND: 404,
        VALIDATION_FAILED: 400,
        FILE_TOO_LARGE: 413,
        INVALID_FILE_TYPE: 400,
        PERMISSION_DENIED: 403
    };
    res.status(statusMap[err.code] || 500).json({
        success: false,
        error: { code: err.code || 'INTERNAL', message: err.message }
    });
});

// GET /api/risks/:riskId/evidence
router.get('/',
    AuthGuard.RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new EvidenceService(db, req.tenantId);
        const list = await svc.list(req.params.riskId);
        res.json({ success: true, data: list });
    })
);

// POST /api/risks/:riskId/evidence
router.post('/',
    AuthGuard.RequirePermission('risks_respond'),
    upload.single('file'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new EvidenceService(db, req.tenantId);
        const evidence = await svc.upload(req.params.riskId, req.file, req.user, req.body);

        const notifSvc = new RemediationNotificationService(db);
        await notifSvc.notifyEvidenceUploaded(req.params.riskId, evidence);

        res.json({ success: true, data: evidence });
    })
);

// PUT /api/risks/:riskId/evidence/:evidenceId
router.put('/:evidenceId',
    AuthGuard.RequirePermission('risks_respond'),
    checkEvidenceAccess,
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new EvidenceService(db, req.tenantId);
        const evidence = await svc.updateMetadata(req.params.evidenceId, req.user, req.body);
        res.json({ success: true, data: evidence });
    })
);

// DELETE /api/risks/:riskId/evidence/:evidenceId
router.delete('/:evidenceId',
    AuthGuard.RequirePermission('risks_respond'),
    checkEvidenceAccess,
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new EvidenceService(db, req.tenantId);
        const evidence = await svc.softDelete(req.params.evidenceId, req.user);
        res.json({ success: true, data: evidence });
    })
);

// POST /api/risks/:riskId/evidence/:evidenceId/validate
router.post('/:evidenceId/validate',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.tenantDb;
        const svc = new EvidenceService(db, req.tenantId);
        const evidence = await svc.validate(req.params.evidenceId, req.user, req.body);
        res.json({ success: true, data: evidence });
    })
);

module.exports = router;
```

- [ ] **Step 2: Mount inside risk.routes.js**

After the `remediationRoutes` mount from Task 2.2, add:

```javascript
router.use('/:riskId/evidence', require('./evidence.routes'));
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/routes/evidence.routes.js backend/src/modules/risks/routes/risk.routes.js
git commit -m "feat(risk): add evidence upload/validate routes"
```

---

# Phase 4: SLA Engine, Notifications & Email Templates

## Task 4.1: slaConfig.service.js

**Files:**
- Create: `backend/src/modules/risks/services/slaConfig.service.js`

- [ ] **Step 1: Write service**

```javascript
/**
 * SLA configuration + computation service.
 * Used by cron job and risk lifecycle code.
 */
const DEFAULT_SLA = {
    escalationEnabled: true,
    critical: { responseDeadlineDays: 3, reminderSchedule: [{ daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    high:     { responseDeadlineDays: 7, reminderSchedule: [{ daysBeforeDeadline: 3, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    medium:   { responseDeadlineDays: 14, reminderSchedule: [{ daysBeforeDeadline: 7, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    low:      { responseDeadlineDays: 30, reminderSchedule: [{ daysBeforeDeadline: 7, notificationType: 'both' }, { daysBeforeDeadline: 1, notificationType: 'both' }], escalationEnabled: true },
    escalationNotificationType: 'both'
};

class SlaConfigService {
    constructor(db) {
        this.db = db;
        this.TenantConfig = db.models.TenantConfig || require('../../shared/models/TenantConfig')(db);
    }

    async get() {
        const config = await this.TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config || !config.remediationSLA || !config.remediationSLA.critical) {
            return DEFAULT_SLA;
        }
        return config.remediationSLA;
    }

    async update(partial, userId) {
        let config = await this.TenantConfig.findOne();
        if (!config) config = new this.TenantConfig({ tenantId: 'default' });
        config.remediationSLA = { ...DEFAULT_SLA, ...(config.remediationSLA || {}), ...partial };
        config.updatedBy = userId;
        await config.save();
        return config.remediationSLA;
    }

    checkReminders(risk, slaConfig) {
        const levelKey = (risk.riskLevel || 'Medium').toLowerCase();
        const levelCfg = slaConfig[levelKey];
        if (!levelCfg || !risk.remediationDeadline) return [];

        const now = new Date();
        const deadline = new Date(risk.remediationDeadline);
        const daysRemaining = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));

        const sentSet = new Set((risk.remindersSent || []).map(r => r.daysBeforeDeadline));
        return (levelCfg.reminderSchedule || []).filter(r =>
            r.daysBeforeDeadline === daysRemaining && !sentSet.has(r.daysBeforeDeadline)
        );
    }

    shouldEscalate(risk, slaConfig) {
        if (!slaConfig.escalationEnabled) return false;
        const levelKey = (risk.riskLevel || 'Medium').toLowerCase();
        const levelCfg = slaConfig[levelKey];
        if (!levelCfg || !levelCfg.escalationEnabled) return false;
        if (!risk.remediationDeadline) return false;
        return new Date() >= new Date(risk.remediationDeadline);
    }
}

SlaConfigService.DEFAULT_SLA = DEFAULT_SLA;
module.exports = SlaConfigService;
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/risks/services/slaConfig.service.js
git commit -m "feat(risk): add SLA configuration service"
```

---

## Task 4.2: SLA cron job

**Files:**
- Create: `backend/src/modules/risks/jobs/remediationSLACheck.js`

- [ ] **Step 1: Write cron script**

```javascript
/**
 * =============================================================================
 * Remediation SLA Check — Daily Cron
 * =============================================================================
 * Runs daily at 00:05 UTC. For each tenant:
 *   1. Load all risks in 'Remediation In Progress'
 *   2. Check reminder schedule → dispatch due reminders
 *   3. Check deadline → escalate if passed
 */
const cron = require('node-cron');
const { getAllTenants } = require('../../../../config/dbManager');
const SlaConfigService = require('../services/slaConfig.service');
const RemediationService = require('../services/remediation.service');
const RemediationNotificationService = require('../services/remediationNotification.service');

async function runForTenant(tenantSlug) {
    const { getTenantDbBySlug } = require('../../../../config/dbManager');
    let db;
    try {
        db = await getTenantDbBySlug(tenantSlug);
    } catch (e) {
        console.warn(`[sla-cron] skip tenant ${tenantSlug}: ${e.message}`);
        return;
    }

    const Risk = db.models.Risk || require('../models/Risk')(db);
    const sla = new SlaConfigService(db);
    const svc = new RemediationService(db);
    const notifSvc = new RemediationNotificationService(db);
    const cfg = await sla.get();

    const risks = await Risk.find({
        currentStatus: { $in: ['Remediation In Progress', 'Escalated'] },
        isDeleted: { $ne: true },
        remediationDeadline: { $exists: true, $ne: null }
    });

    for (const risk of risks) {
        try {
            // Reminders (only while In Progress, not already escalated)
            if (risk.currentStatus === 'Remediation In Progress') {
                const dueReminders = sla.checkReminders(risk, cfg);
                for (const reminder of dueReminders) {
                    await notifSvc.notifySlaReminder(risk, reminder);
                    risk.remindersSent = risk.remindersSent || [];
                    risk.remindersSent.push({ daysBeforeDeadline: reminder.daysBeforeDeadline, sentAt: new Date() });
                }
                if (dueReminders.length) await risk.save();

                // Escalation
                if (sla.shouldEscalate(risk, cfg)) {
                    await svc.escalateRisk(risk, 'SLA deadline exceeded');
                    await notifSvc.notifyEscalation(risk);
                }
            }
        } catch (err) {
            console.error(`[sla-cron] risk ${risk.riskId} failed:`, err.message);
        }
    }
}

async function runSLACheck() {
    const started = Date.now();
    console.log('[sla-cron] start');
    try {
        const tenants = await getAllTenants();
        for (const t of tenants) {
            await runForTenant(t.slug || t.tenantId);
        }
    } catch (err) {
        console.error('[sla-cron] fatal:', err);
    }
    console.log(`[sla-cron] done in ${Date.now() - started}ms`);
}

function start() {
    // Every day at 00:05 UTC
    cron.schedule('5 0 * * *', runSLACheck, { timezone: 'UTC' });
    console.log('[sla-cron] scheduled: 0 5 * * * UTC');
}

module.exports = { start, runSLACheck };
```

- [ ] **Step 2: Wire into server.js**

Open `backend/server.js` and near the bottom (before `app.listen`), add:

```javascript
// Remediation SLA cron
require('./src/modules/risks/jobs/remediationSLACheck').start();
```

- [ ] **Step 3: Verify dbManager exports**

```bash
grep -n "getAllTenants\|getTenantDbBySlug" "C:/Users/amkal/OneDrive/Desktop/TPRM TOOL/backend/config/dbManager.js" | head -5
```

If either is missing, you must add equivalent exports to `dbManager.js`. Adapt the cron to call whatever export `dbManager.js` already provides for iterating tenants (e.g., `listTenants()`). Do NOT fabricate — read the file first and match existing names.

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/risks/jobs/remediationSLACheck.js backend/server.js
git commit -m "feat(risk): add daily SLA check cron for reminders and escalation"
```

---

## Task 4.3: Notification dispatch service

**Files:**
- Create: `backend/src/modules/risks/services/remediationNotification.service.js`

- [ ] **Step 1: Write service**

```javascript
/**
 * Remediation notifications — creates in-app Notification docs and queues emails.
 * Uses existing shared/utils/emailService for SMTP.
 */
const path = require('path');
const fs = require('fs');

class RemediationNotificationService {
    constructor(db) {
        this.db = db;
        this.Notification = db.models.Notification || require('../../shared/models/Notification')(db);
        this.User = db.models.User || require('../../access_control/models/User')(db);
        this.Risk = db.models.Risk || require('../models/Risk')(db);
    }

    async _createInApp(recipient, type, title, message, link, riskId) {
        return this.Notification.create({
            recipient,
            type,
            title,
            message,
            link,
            resourceId: riskId,
            resourceType: 'Risk'
        });
    }

    async _sendEmail(to, templateName, subject, data) {
        try {
            const emailService = require('../../shared/utils/emailService');
            const tplPath = path.join(__dirname, '..', 'templates', 'email', `${templateName}.hbs`);
            if (!fs.existsSync(tplPath)) {
                console.warn(`[notif] template missing: ${tplPath}`);
                return;
            }
            const html = fs.readFileSync(tplPath, 'utf-8')
                .replace(/\{\{(\w+)\}\}/g, (_, key) => String(data[key] ?? ''));
            if (typeof emailService.sendMail === 'function') {
                await emailService.sendMail({ to, subject, html });
            } else if (typeof emailService === 'function') {
                await emailService({ to, subject, html });
            } else {
                console.warn('[notif] emailService has no recognizable export');
            }
        } catch (err) {
            console.warn(`[notif] email send failed for ${templateName}:`, err.message);
            // do not throw — notifications must not block workflow
        }
    }

    async _findUsersByRole(role) {
        return this.User.find({ role, isActive: true }).select('_id name email notificationPreferences');
    }

    _prefAllows(user, category) {
        const p = user.notificationPreferences;
        if (!p) return true; // default allow
        return p.email?.enabled !== false && p.email?.[category] !== false;
    }

    // -------------------------------------------------------------------
    // Dispatch methods — one per notification type
    // -------------------------------------------------------------------

    async notifyPlanApprovalRequired(risk) {
        const bos = await this._findUsersByRole('Business Owner');
        const rms = await this._findUsersByRole('Risk Manager');
        const link = `/risks/${risk._id}`;
        const title = `Remediation plan needs your approval`;
        const message = `Risk ${risk.riskId}: ${risk.title}`;

        for (const u of [...bos, ...rms]) {
            await this._createInApp(u._id, 'REMEDIATION_PLAN_APPROVAL_REQUIRED', title, message, link, risk._id);
            if (this._prefAllows(u, 'riskRemediation')) {
                await this._sendEmail(u.email, 'planReviewRequired', title, {
                    userName: u.name, riskId: risk.riskId, riskTitle: risk.title, link
                });
            }
        }
    }

    async notifyPlanApproved(risk) {
        const creator = risk.raisedBy ? await this.User.findById(risk.raisedBy) : null;
        const link = `/risks/${risk._id}`;
        if (creator) {
            await this._createInApp(creator._id, 'REMEDIATION_PLAN_APPROVED', 'Plan approved', `Risk ${risk.riskId} plan approved; vendor notified`, link, risk._id);
            await this._sendEmail(creator.email, 'planApproved', 'Remediation plan approved', { userName: creator.name, riskId: risk.riskId, riskTitle: risk.title, deadline: risk.remediationDeadline, link });
        }
    }

    async notifyPlanRejected(risk, reason) {
        const creator = risk.raisedBy ? await this.User.findById(risk.raisedBy) : null;
        if (creator) {
            const link = `/risks/${risk._id}`;
            await this._createInApp(creator._id, 'REMEDIATION_PLAN_REJECTED', 'Plan rejected', `Reason: ${reason}`, link, risk._id);
            await this._sendEmail(creator.email, 'planRejected', 'Remediation plan rejected', { userName: creator.name, riskId: risk.riskId, reason, link });
        }
    }

    async notifySlaReminder(risk, reminder) {
        const vendorUser = await this.User.findOne({ vendorId: risk.vendorId, role: 'Vendor' });
        if (!vendorUser) return;
        const link = `/risks/${risk._id}`;
        const msg = `${reminder.daysBeforeDeadline} day(s) until deadline`;
        if (reminder.notificationType !== 'email') {
            await this._createInApp(vendorUser._id, 'REMEDIATION_SLA_REMINDER', 'SLA reminder', msg, link, risk._id);
        }
        if (reminder.notificationType !== 'in_app') {
            await this._sendEmail(vendorUser.email, 'slaReminder', 'Remediation deadline reminder', {
                userName: vendorUser.name, riskId: risk.riskId, daysRemaining: reminder.daysBeforeDeadline, link
            });
        }
    }

    async notifyEscalation(risk) {
        const link = `/risks/${risk._id}`;
        if (risk.businessManagerId) {
            const bm = await this.User.findById(risk.businessManagerId);
            if (bm) {
                await this._createInApp(bm._id, 'REMEDIATION_ESCALATION_BM', 'Risk escalated to you', `Risk ${risk.riskId}`, link, risk._id);
                await this._sendEmail(bm.email, 'escalationBM', 'Risk escalation', { userName: bm.name, riskId: risk.riskId, riskTitle: risk.title, link });
            }
        }
        const vendorUser = await this.User.findOne({ vendorId: risk.vendorId, role: 'Vendor' });
        if (vendorUser) {
            await this._createInApp(vendorUser._id, 'REMEDIATION_ESCALATION_VENDOR', 'Risk escalated', `Risk ${risk.riskId} escalated to Business Manager`, link, risk._id);
            await this._sendEmail(vendorUser.email, 'escalationVendor', 'Your risk has been escalated', { userName: vendorUser.name, riskId: risk.riskId, link });
        }
    }

    async notifyEvidenceUploaded(riskId, evidence) {
        const risk = await this.Risk.findById(riskId).populate('vendorId', 'businessOwnerId');
        if (!risk) return;
        const boId = risk.vendorId?.businessOwnerId;
        if (!boId) return;
        const bo = await this.User.findById(boId);
        if (!bo) return;
        const link = `/risks/${risk._id}`;
        await this._createInApp(bo._id, 'REMEDIATION_EVIDENCE_UPLOADED', 'New evidence uploaded', evidence.fileName, link, risk._id);
        await this._sendEmail(bo.email, 'evidenceUploaded', 'New evidence', { userName: bo.name, riskId: risk.riskId, fileName: evidence.fileName, link });
    }

    async notifyValidationRequested(risk) {
        const admins = await this._findUsersByRole('Administrator');
        const rms = await this._findUsersByRole('Risk Manager');
        const link = `/risks/${risk._id}`;
        for (const u of [...admins, ...rms]) {
            await this._createInApp(u._id, 'REMEDIATION_VALIDATION_REQUESTED', 'Evidence ready for validation', risk.riskId, link, risk._id);
            await this._sendEmail(u.email, 'validationRequested', 'Evidence ready for validation', { userName: u.name, riskId: risk.riskId, link });
        }
    }

    async notifyFinalApprovalRequired(risk) {
        const bos = await this._findUsersByRole('Business Owner');
        const rms = await this._findUsersByRole('Risk Manager');
        const link = `/risks/${risk._id}`;
        for (const u of [...bos, ...rms]) {
            await this._createInApp(u._id, 'REMEDIATION_FINAL_APPROVAL_REQUIRED', 'Final approval needed', risk.riskId, link, risk._id);
            await this._sendEmail(u.email, 'finalApprovalRequired', 'Final approval needed', { userName: u.name, riskId: risk.riskId, link });
        }
    }

    async notifyRiskResolved(risk) {
        const ids = new Set();
        if (risk.raisedBy) ids.add(String(risk.raisedBy));
        if (risk.businessManagerId) ids.add(String(risk.businessManagerId));
        const users = await this.User.find({ _id: { $in: Array.from(ids) } });
        const vendorUser = await this.User.findOne({ vendorId: risk.vendorId, role: 'Vendor' });
        if (vendorUser) users.push(vendorUser);
        const link = `/risks/${risk._id}`;
        for (const u of users) {
            await this._createInApp(u._id, 'REMEDIATION_RISK_RESOLVED', 'Risk resolved', risk.riskId, link, risk._id);
            await this._sendEmail(u.email, 'riskResolved', 'Risk resolved', { userName: u.name, riskId: risk.riskId, link });
        }
    }

    async notifyOverrideUsed(risk, actor, stage, reason) {
        const rms = await this._findUsersByRole('Risk Manager');
        const admins = await this._findUsersByRole('Administrator');
        const link = `/risks/${risk._id}`;
        for (const u of [...rms, ...admins]) {
            if (String(u._id) === String(actor._id)) continue;
            const msg = `${stage} approval overridden by ${actor.name || actor.role}: ${reason.slice(0, 140)}`;
            await this._createInApp(u._id, 'REMEDIATION_OVERRIDE_USED', 'Approval override used', msg, link, risk._id);
            await this._sendEmail(u.email, 'overrideUsed', 'Approval override used', {
                userName: u.name, riskId: risk.riskId, actorName: actor.name, stage, reason, link
            });
        }
    }
}

module.exports = RemediationNotificationService;
```

- [ ] **Step 2: Verify emailService export shape before committing**

```bash
grep -n "module.exports\|exports\." "C:/Users/amkal/OneDrive/Desktop/TPRM TOOL/backend/src/modules/shared/utils/emailService.js" | head -10
```

If the export is neither a function nor has `sendMail`, adapt `_sendEmail` to whatever function is actually exported. Do not fabricate.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/services/remediationNotification.service.js
git commit -m "feat(risk): add remediation notification dispatch service"
```

---

## Task 4.4: Email templates (11 files)

**Files:**
- Create: `backend/src/modules/risks/templates/email/planReviewRequired.hbs`
- Create: `backend/src/modules/risks/templates/email/planApproved.hbs`
- Create: `backend/src/modules/risks/templates/email/planRejected.hbs`
- Create: `backend/src/modules/risks/templates/email/slaReminder.hbs`
- Create: `backend/src/modules/risks/templates/email/escalationBM.hbs`
- Create: `backend/src/modules/risks/templates/email/escalationVendor.hbs`
- Create: `backend/src/modules/risks/templates/email/evidenceUploaded.hbs`
- Create: `backend/src/modules/risks/templates/email/validationRequested.hbs`
- Create: `backend/src/modules/risks/templates/email/finalApprovalRequired.hbs`
- Create: `backend/src/modules/risks/templates/email/riskResolved.hbs`
- Create: `backend/src/modules/risks/templates/email/overrideUsed.hbs`

- [ ] **Step 1: Create template directory**

```bash
mkdir -p "backend/src/modules/risks/templates/email"
```

- [ ] **Step 2: Create each template**

Each template is a minimal HTML fragment. The notification service uses a simple `{{var}}` replacement (no full Handlebars), so the variable names must match what each notify method passes.

**`planReviewRequired.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Risk <strong>{{riskId}}</strong> — {{riskTitle}} — has a remediation plan awaiting your review.</p>
<p><a href="{{link}}">Open risk</a></p>
```

**`planApproved.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Remediation plan for <strong>{{riskId}}</strong> has been approved. Vendor must complete remediation by {{deadline}}.</p>
<p><a href="{{link}}">Open risk</a></p>
```

**`planRejected.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Remediation plan for <strong>{{riskId}}</strong> was rejected.</p>
<p>Reason: {{reason}}</p>
<p><a href="{{link}}">Revise plan</a></p>
```

**`slaReminder.hbs`:**
```html
<p>Hi {{userName}},</p>
<p><strong>{{daysRemaining}} day(s)</strong> remaining to complete remediation for risk <strong>{{riskId}}</strong>.</p>
<p><a href="{{link}}">Open risk</a></p>
```

**`escalationBM.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Risk <strong>{{riskId}}</strong> — {{riskTitle}} — has been escalated to you because the vendor did not respond within SLA.</p>
<p><a href="{{link}}">Review & intervene</a></p>
```

**`escalationVendor.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Your risk <strong>{{riskId}}</strong> has been escalated to a Business Manager because the SLA deadline passed without a response.</p>
<p><a href="{{link}}">Open risk</a></p>
```

**`evidenceUploaded.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>New evidence uploaded for risk <strong>{{riskId}}</strong>: {{fileName}}</p>
<p><a href="{{link}}">Review evidence</a></p>
```

**`validationRequested.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Risk <strong>{{riskId}}</strong> is ready for validation. Vendor has submitted evidence.</p>
<p><a href="{{link}}">Validate evidence</a></p>
```

**`finalApprovalRequired.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Risk <strong>{{riskId}}</strong> has been validated and needs your final approval before closure.</p>
<p><a href="{{link}}">Approve & close</a></p>
```

**`riskResolved.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Risk <strong>{{riskId}}</strong> has been resolved and closed.</p>
<p><a href="{{link}}">View risk</a></p>
```

**`overrideUsed.hbs`:**
```html
<p>Hi {{userName}},</p>
<p>Approval override used on risk <strong>{{riskId}}</strong> ({{stage}} stage) by {{actorName}}.</p>
<p>Reason: {{reason}}</p>
<p><a href="{{link}}">View audit trail</a></p>
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/templates/email/
git commit -m "feat(risk): add 11 remediation email templates"
```

---

## Task 4.5: SLA config routes

**Files:**
- Create: `backend/src/modules/risks/routes/slaConfig.routes.js`

- [ ] **Step 1: Write routes**

```javascript
const express = require('express');
const router = express.Router();
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const SlaConfigService = require('../services/slaConfig.service');

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[sla-config]', err);
    res.status(500).json({ success: false, error: { code: err.code || 'INTERNAL', message: err.message } });
});

// GET /api/admin/remediation-sla
router.get('/',
    AuthGuard.RequirePermission('settings_manage'),
    wrap(async (req, res) => {
        const svc = new SlaConfigService(req.tenantDb);
        const cfg = await svc.get();
        res.json({ success: true, data: cfg });
    })
);

// PUT /api/admin/remediation-sla
router.put('/',
    AuthGuard.RequirePermission('settings_manage'),
    wrap(async (req, res) => {
        const svc = new SlaConfigService(req.tenantDb);
        const cfg = await svc.update(req.body, req.user._id);
        res.json({ success: true, data: cfg });
    })
);

module.exports = router;
```

- [ ] **Step 2: Mount in server.js**

Below the `/api/risks` mount add:

```javascript
app.use('/api/admin/remediation-sla', require('./src/modules/risks/routes/slaConfig.routes'));
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/risks/routes/slaConfig.routes.js backend/server.js
git commit -m "feat(risk): add SLA configuration API"
```

---

## Task 4.6: Remediation template CRUD

**Files:**
- Create: `backend/src/modules/risks/services/remediationTemplate.service.js`
- Create: `backend/src/modules/risks/routes/remediationTemplate.routes.js`

- [ ] **Step 1: Write service**

```javascript
class RemediationTemplateService {
    constructor(db) {
        this.db = db;
        this.RemediationTemplate = db.models.RemediationTemplate || require('../models/RemediationTemplate')(db);
    }

    async list(filters = {}) {
        const q = { isActive: true };
        if (filters.riskTypeId) q.riskTypeId = filters.riskTypeId;
        if (filters.riskCategoryId) q.riskCategoryId = filters.riskCategoryId;
        if (filters.riskLevel) q.riskLevels = filters.riskLevel;
        return this.RemediationTemplate.find(q).sort({ usageCount: -1, name: 1 });
    }

    async get(id) {
        return this.RemediationTemplate.findById(id);
    }

    async create(data, userId) {
        const templateId = await this.RemediationTemplate.generateTemplateId();
        const template = new this.RemediationTemplate({
            ...data,
            templateId,
            createdBy: userId,
            isActive: true
        });
        await template.save();
        return template;
    }

    async update(id, data) {
        const t = await this.RemediationTemplate.findById(id);
        if (!t) { const e = new Error('TEMPLATE_NOT_FOUND'); e.code = 'TEMPLATE_NOT_FOUND'; throw e; }
        const { templateId, createdBy, usageCount, ...rest } = data;
        Object.assign(t, rest);
        await t.save();
        return t;
    }

    async softDelete(id) {
        const t = await this.RemediationTemplate.findById(id);
        if (!t) { const e = new Error('TEMPLATE_NOT_FOUND'); e.code = 'TEMPLATE_NOT_FOUND'; throw e; }
        t.isActive = false;
        await t.save();
        return t;
    }

    async suggestForRisk(riskTypeId, riskCategoryId, riskLevel) {
        return this.RemediationTemplate.find({
            isActive: true,
            $or: [
                { riskTypeId, riskCategoryId, riskLevels: riskLevel },
                { riskTypeId, riskLevels: riskLevel },
                { riskTypeId }
            ]
        }).sort({ usageCount: -1 }).limit(5);
    }
}

module.exports = RemediationTemplateService;
```

- [ ] **Step 2: Write routes**

```javascript
const express = require('express');
const router = express.Router();
const { AuthGuard } = require('../../../security/middleware/AuthGuard');
const RemediationTemplateService = require('../services/remediationTemplate.service');

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
    console.error('[remediation-template]', err);
    const status = err.code === 'TEMPLATE_NOT_FOUND' ? 404 : 500;
    res.status(status).json({ success: false, error: { code: err.code || 'INTERNAL', message: err.message } });
});

router.get('/',
    AuthGuard.RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const list = await svc.list(req.query);
        res.json({ success: true, data: list });
    })
);

router.get('/:id',
    AuthGuard.RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const t = await svc.get(req.params.id);
        if (!t) return res.status(404).json({ success: false, error: { code: 'TEMPLATE_NOT_FOUND', message: 'Not found' } });
        res.json({ success: true, data: t });
    })
);

router.post('/',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const t = await svc.create(req.body, req.user._id);
        res.json({ success: true, data: t });
    })
);

router.put('/:id',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const t = await svc.update(req.params.id, req.body);
        res.json({ success: true, data: t });
    })
);

router.delete('/:id',
    AuthGuard.RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const t = await svc.softDelete(req.params.id);
        res.json({ success: true, data: t });
    })
);

router.post('/suggest',
    AuthGuard.RequirePermission('risks_view'),
    wrap(async (req, res) => {
        const svc = new RemediationTemplateService(req.tenantDb);
        const list = await svc.suggestForRisk(req.body.riskTypeId, req.body.riskCategoryId, req.body.riskLevel);
        res.json({ success: true, data: list });
    })
);

module.exports = router;
```

- [ ] **Step 3: Mount in server.js**

```javascript
app.use('/api/remediation-templates', require('./src/modules/risks/routes/remediationTemplate.routes'));
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/risks/services/remediationTemplate.service.js backend/src/modules/risks/routes/remediationTemplate.routes.js backend/server.js
git commit -m "feat(risk): add remediation template CRUD"
```

---

## Task 4.7: Seed default templates and SLA

**Files:**
- Create: `backend/seed/remediationTemplates.js`

- [ ] **Step 1: Write seed script**

```javascript
/**
 * Seed 7 default remediation templates and default SLA config.
 * Usage: node seed/remediationTemplates.js <tenantSlug>
 */
const mongoose = require('mongoose');
require('dotenv').config();

const DEFAULTS = [
    {
        name: 'Multi-Factor Authentication Implementation',
        description: 'Enable MFA across all user accounts',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Enable MFA in IdP', description: 'Enable MFA for all user accounts in the identity provider', estimatedEffort: '2 hours' },
            { stepNumber: 2, title: 'Configure authenticator app', description: 'Roll out authenticator apps to users', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Test login flows', description: 'Verify MFA is enforced on all login paths', estimatedEffort: '4 hours' },
            { stepNumber: 4, title: 'Document process', description: 'Publish user documentation and support runbook', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'MFA settings screen showing enforcement enabled', examples: ['IdP admin console'] },
            { type: 'document', description: 'User documentation and rollout memo' }
        ]
    },
    {
        name: 'TLS 1.2+ Configuration',
        description: 'Disable deprecated TLS versions across services',
        riskLevels: ['Critical', 'High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Audit current TLS config', description: 'Scan all public endpoints', estimatedEffort: '4 hours' },
            { stepNumber: 2, title: 'Update server config', description: 'Disable TLS 1.0/1.1 and weak ciphers', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Verify via SSL Labs', description: 'Achieve A rating on SSL Labs test', estimatedEffort: '1 hour' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'SSL Labs report' },
            { type: 'config_file', description: 'Updated server config snippet' }
        ]
    },
    {
        name: 'Data Encryption at Rest',
        description: 'Encrypt sensitive data in storage',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Identify sensitive data', description: 'Classify data stores', estimatedEffort: '1 day' },
            { stepNumber: 2, title: 'Select encryption method', description: 'Choose KMS or DB-native encryption', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Implement encryption', description: 'Enable encryption on all relevant stores', estimatedEffort: '2 days' },
            { stepNumber: 4, title: 'Test decryption', description: 'Verify data remains readable and performant', estimatedEffort: '4 hours' }
        ],
        requiredEvidence: [
            { type: 'screenshot', description: 'Encryption config screen' },
            { type: 'document', description: 'Encryption standards document' }
        ]
    },
    {
        name: 'Regular Security Patching',
        description: 'Establish patch management cadence',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Create patch schedule', description: 'Define SLAs per severity', estimatedEffort: '4 hours' },
            { stepNumber: 2, title: 'Implement patches', description: 'Apply outstanding critical patches', estimatedEffort: '2 days' },
            { stepNumber: 3, title: 'Verify installation', description: 'Confirm via vulnerability scan', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Document exceptions', description: 'List any systems with deferred patching and why', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'log', description: 'Patch installation log' },
            { type: 'document', description: 'Scan results confirming patches applied' }
        ]
    },
    {
        name: 'Access Control Review',
        description: 'Periodic review of user access',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Export user list', description: 'Pull user+role list from IAM', estimatedEffort: '1 hour' },
            { stepNumber: 2, title: 'Review access rights', description: 'Compare against role matrix', estimatedEffort: '1 day' },
            { stepNumber: 3, title: 'Remove inactive users', description: 'Disable or delete', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Update policies', description: 'Reflect review outcomes in access policy', estimatedEffort: '2 hours' }
        ],
        requiredEvidence: [
            { type: 'document', description: 'Updated user list' },
            { type: 'screenshot', description: 'Policy update evidence' }
        ]
    },
    {
        name: 'Incident Response Plan',
        description: 'Document and test IR process',
        riskLevels: ['Critical', 'High'],
        remediationSteps: [
            { stepNumber: 1, title: 'Create response team', description: 'Assign roles', estimatedEffort: '2 hours' },
            { stepNumber: 2, title: 'Define escalation paths', description: 'Document who to call when', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Document procedures', description: 'Write runbooks per incident type', estimatedEffort: '2 days' },
            { stepNumber: 4, title: 'Conduct drill', description: 'Tabletop exercise', estimatedEffort: '1 day' }
        ],
        requiredEvidence: [
            { type: 'document', description: 'IR plan document' },
            { type: 'document', description: 'Drill attendance and findings report' }
        ]
    },
    {
        name: 'Data Backup Testing',
        description: 'Verify backups are restorable',
        riskLevels: ['High', 'Medium'],
        remediationSteps: [
            { stepNumber: 1, title: 'Schedule backup test', description: 'Pick representative data set', estimatedEffort: '1 hour' },
            { stepNumber: 2, title: 'Perform restoration', description: 'Restore to isolated environment', estimatedEffort: '4 hours' },
            { stepNumber: 3, title: 'Verify data integrity', description: 'Validate restored data', estimatedEffort: '2 hours' },
            { stepNumber: 4, title: 'Document results', description: 'Capture test report', estimatedEffort: '1 hour' }
        ],
        requiredEvidence: [
            { type: 'log', description: 'Restoration log' },
            { type: 'document', description: 'Test report' }
        ]
    }
];

async function seed(tenantSlug) {
    const { getTenantDbBySlug } = require('../config/dbManager');
    const db = await getTenantDbBySlug(tenantSlug);
    const RemediationTemplate = require('../src/modules/risks/models/RemediationTemplate')(db);
    const TenantConfig = require('../src/modules/shared/models/TenantConfig')(db);
    const User = require('../src/modules/access_control/models/User')(db);

    const admin = await User.findOne({ role: 'Administrator' });
    if (!admin) throw new Error('No Administrator user found in tenant');

    // Templates
    for (const t of DEFAULTS) {
        const exists = await RemediationTemplate.findOne({ name: t.name });
        if (exists) { console.log(`skip ${t.name}`); continue; }
        const templateId = await RemediationTemplate.generateTemplateId();
        await RemediationTemplate.create({ ...t, templateId, createdBy: admin._id, isActive: true });
        console.log(`created ${t.name}`);
    }

    // SLA
    let cfg = await TenantConfig.findOne();
    if (!cfg) cfg = new TenantConfig({ tenantId: tenantSlug });
    if (!cfg.remediationSLA || !cfg.remediationSLA.critical) {
        const SlaConfigService = require('../src/modules/risks/services/slaConfig.service');
        cfg.remediationSLA = SlaConfigService.DEFAULT_SLA;
        await cfg.save();
        console.log('default SLA config seeded');
    }

    console.log('done');
    process.exit(0);
}

const tenantSlug = process.argv[2];
if (!tenantSlug) { console.error('Usage: node seed/remediationTemplates.js <tenantSlug>'); process.exit(1); }
seed(tenantSlug).catch(err => { console.error(err); process.exit(1); });
```

- [ ] **Step 2: Commit**

```bash
git add backend/seed/remediationTemplates.js
git commit -m "feat(risk): seed default remediation templates and SLA config"
```

---

## Task 4.8: Backend smoke test

**Files:**
- Create: `backend/tests/test-remediation-workflow.js`

- [ ] **Step 1: Write smoke test (following test-assessment-workflow.js pattern)**

```javascript
/**
 * =============================================================================
 * Remediation Workflow — E2E Smoke Test
 * =============================================================================
 * Exercises:
 *   submitPlan → approvePlan (BO) → approvePlan (RM) → ready-for-validation
 *   → validate → finalApprove (BO) → finalApprove (RM) → Resolved
 *
 * Usage:  node tests/test-remediation-workflow.js
 * Prereqs: backend running; test admin exists; a vendor with an existing risk
 */
const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5002';
const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@acme.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'password123';

function request(method, pathStr, body, token) {
    return new Promise((resolve, reject) => {
        const url = new URL(BASE_URL + pathStr);
        const data = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        }, (res) => {
            let buf = '';
            res.on('data', c => buf += c);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(buf) }); }
                catch { resolve({ status: res.statusCode, body: buf }); }
            });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

async function main() {
    console.log('1. Login');
    const login = await request('POST', '/api/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    if (login.status !== 200) throw new Error('login failed: ' + JSON.stringify(login.body));
    const token = login.body.token;

    console.log('2. Fetch a risk in Awaiting Remediation Plan or Awaiting Vendor Response');
    const risksRes = await request('GET', '/api/risks?limit=5', null, token);
    const candidate = (risksRes.body.risks || []).find(r =>
        ['Awaiting Remediation Plan', 'Awaiting Vendor Response'].includes(r.currentStatus)
    );
    if (!candidate) {
        console.log('[SKIP] No candidate risk in testable state.');
        process.exit(0);
    }
    const riskId = candidate._id;
    console.log('   using risk', candidate.riskId, candidate.currentStatus);

    console.log('3. Submit remediation plan');
    const submitRes = await request('POST', `/api/risks/${riskId}/remediation-plan`, {
        steps: [{ stepNumber: 1, title: 'Test step', description: 'Smoke test step' }]
    }, token);
    console.log('   status', submitRes.status, submitRes.body?.data?.currentStatus);
    if (submitRes.status !== 200) throw new Error('submitPlan failed');

    console.log('4. Approve plan (admin override path - admin counts as both BO+RM)');
    const approveRes = await request('POST', `/api/risks/${riskId}/remediation-plan/approve`, { comments: 'Test approved' }, token);
    console.log('   status', approveRes.status, approveRes.body?.data?.currentStatus);

    console.log('5. Mark ready for validation');
    const readyRes = await request('POST', `/api/risks/${riskId}/remediation/ready-for-validation`, {}, token);
    console.log('   status', readyRes.status, readyRes.body?.data?.currentStatus);

    console.log('6. Validate');
    const valRes = await request('POST', `/api/risks/${riskId}/remediation/validate`, { notes: 'OK' }, token);
    console.log('   status', valRes.status, valRes.body?.data?.currentStatus);

    console.log('7. Final approve');
    const finalRes = await request('POST', `/api/risks/${riskId}/remediation/final-approve`, { comments: 'Closed' }, token);
    console.log('   status', finalRes.status, finalRes.body?.data?.currentStatus);

    if (finalRes.body?.data?.currentStatus !== 'Resolved') {
        console.log('[WARN] did not reach Resolved — admin may not satisfy both BO+RM paths in your role mapping');
    } else {
        console.log('[PASS] full workflow reached Resolved');
    }
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
```

- [ ] **Step 2: Run smoke test**

Start the backend in another terminal (`cd backend && npm run dev`), then:

```bash
cd backend && node tests/test-remediation-workflow.js
```

Expected: Either `[PASS]` or `[SKIP]` (if no candidate risk), NOT an unhandled error.

- [ ] **Step 3: Commit**

```bash
git add backend/tests/test-remediation-workflow.js
git commit -m "test(risk): add remediation workflow smoke test"
```

---

# Phase 5: Frontend

## Task 5.1: API client

**Files:**
- Create: `frontend/src/services/remediationApi.ts`

- [ ] **Step 1: Write API client**

```typescript
import axios from 'axios';

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5002/api',
});

api.interceptors.request.use(cfg => {
    const token = localStorage.getItem('token');
    if (token) cfg.headers.Authorization = `Bearer ${token}`;
    return cfg;
});

export interface RemediationStep {
    stepNumber: number;
    title: string;
    description: string;
    estimatedEffort?: string;
    responsibilities?: string[];
}

export interface RemediationTemplate {
    _id: string;
    templateId: string;
    name: string;
    description?: string;
    riskLevels: string[];
    remediationSteps: RemediationStep[];
    requiredEvidence: Array<{ type: string; description: string; examples?: string[] }>;
    usageCount: number;
}

export interface Evidence {
    _id: string;
    evidenceId: string;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    evidenceType: string;
    description?: string;
    uploadedBy: { _id: string; name: string; role: string };
    uploadedAt: string;
    isValidated: boolean;
    validationStatus: 'pending' | 'approved' | 'rejected';
    validationNotes?: string;
}

export const remediationApi = {
    submitPlan: (riskId: string, payload: { steps: RemediationStep[]; templateId?: string; businessManagerId?: string }) =>
        api.post(`/risks/${riskId}/remediation-plan`, payload).then(r => r.data),
    approvePlan: (riskId: string, comments: string) =>
        api.post(`/risks/${riskId}/remediation-plan/approve`, { comments }).then(r => r.data),
    rejectPlan: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation-plan/reject`, { reason }).then(r => r.data),
    overridePlan: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation-plan/approve-override`, { reason }).then(r => r.data),
    readyForValidation: (riskId: string) =>
        api.post(`/risks/${riskId}/remediation/ready-for-validation`, {}).then(r => r.data),
    validate: (riskId: string, notes: string) =>
        api.post(`/risks/${riskId}/remediation/validate`, { notes }).then(r => r.data),
    rejectValidation: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation/validate/reject`, { reason }).then(r => r.data),
    finalApprove: (riskId: string, comments: string) =>
        api.post(`/risks/${riskId}/remediation/final-approve`, { comments }).then(r => r.data),
    finalApproveOverride: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/remediation/final-approve-override`, { reason }).then(r => r.data),
    escalationApprove: (riskId: string, extendDays: number) =>
        api.post(`/risks/${riskId}/escalation/approve`, { extendDays }).then(r => r.data),
    escalationReject: (riskId: string, reason: string) =>
        api.post(`/risks/${riskId}/escalation/reject`, { reason }).then(r => r.data),
    assignBusinessManager: (riskId: string, businessManagerId: string) =>
        api.post(`/risks/${riskId}/assign-business-manager`, { businessManagerId }).then(r => r.data),

    listEvidence: (riskId: string): Promise<{ success: boolean; data: Evidence[] }> =>
        api.get(`/risks/${riskId}/evidence`).then(r => r.data),
    uploadEvidence: (riskId: string, formData: FormData) =>
        api.post(`/risks/${riskId}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data),
    updateEvidence: (riskId: string, evidenceId: string, data: { description?: string; evidenceType?: string }) =>
        api.put(`/risks/${riskId}/evidence/${evidenceId}`, data).then(r => r.data),
    deleteEvidence: (riskId: string, evidenceId: string) =>
        api.delete(`/risks/${riskId}/evidence/${evidenceId}`).then(r => r.data),
    validateEvidence: (riskId: string, evidenceId: string, status: 'approved' | 'rejected', notes: string) =>
        api.post(`/risks/${riskId}/evidence/${evidenceId}/validate`, { status, notes }).then(r => r.data),

    listTemplates: (filters?: { riskTypeId?: string; riskCategoryId?: string; riskLevel?: string }) =>
        api.get('/remediation-templates', { params: filters }).then(r => r.data),
    getTemplate: (id: string) => api.get(`/remediation-templates/${id}`).then(r => r.data),
    createTemplate: (data: Partial<RemediationTemplate>) => api.post('/remediation-templates', data).then(r => r.data),
    updateTemplate: (id: string, data: Partial<RemediationTemplate>) => api.put(`/remediation-templates/${id}`, data).then(r => r.data),
    deleteTemplate: (id: string) => api.delete(`/remediation-templates/${id}`).then(r => r.data),
    suggestTemplates: (riskTypeId: string, riskCategoryId: string, riskLevel: string) =>
        api.post('/remediation-templates/suggest', { riskTypeId, riskCategoryId, riskLevel }).then(r => r.data),

    getSla: () => api.get('/admin/remediation-sla').then(r => r.data),
    updateSla: (data: any) => api.put('/admin/remediation-sla', data).then(r => r.data),
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/services/remediationApi.ts
git commit -m "feat(frontend): add remediation API client"
```

---

## Task 5.2: SLA countdown + Evidence gallery components

**Files:**
- Create: `frontend/src/components/SlaCountdown.tsx`
- Create: `frontend/src/components/EvidenceGallery.tsx`

- [ ] **Step 1: SlaCountdown**

```tsx
import React from 'react';
import { Badge } from './ui/badge';

interface Props { deadline?: string | Date | null; }

export default function SlaCountdown({ deadline }: Props) {
    if (!deadline) return null;
    const d = new Date(deadline);
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    let variant: 'default' | 'destructive' | 'secondary' = 'default';
    let label = `${days} days remaining`;
    if (days < 0) {
        variant = 'destructive';
        label = `Overdue by ${Math.abs(days)} days`;
    } else if (days <= 3) {
        variant = 'destructive';
    } else if (days <= 7) {
        variant = 'secondary';
    }

    return (
        <div className="flex items-center gap-2">
            <Badge variant={variant}>{label}</Badge>
            <span className="text-xs text-muted-foreground">Deadline: {d.toLocaleDateString()}</span>
        </div>
    );
}
```

- [ ] **Step 2: EvidenceGallery**

```tsx
import React, { useEffect, useState } from 'react';
import { remediationApi, Evidence } from '../services/remediationApi';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { useAuth } from '../context/AuthContext';

interface Props { riskId: string; canUpload: boolean; canValidate: boolean; }

export default function EvidenceGallery({ riskId, canUpload, canValidate }: Props) {
    const [items, setItems] = useState<Evidence[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const { user } = useAuth();

    const load = async () => {
        setLoading(true);
        try {
            const res = await remediationApi.listEvidence(riskId);
            setItems(res.data || []);
        } finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [riskId]);

    const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', f);
            fd.append('evidenceType', 'document');
            fd.append('description', '');
            await remediationApi.uploadEvidence(riskId, fd);
            await load();
        } catch (err: any) {
            alert('Upload failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setUploading(false); e.target.value = ''; }
    };

    const onValidate = async (evId: string, status: 'approved' | 'rejected') => {
        const notes = prompt(`${status} notes (optional):`) || '';
        await remediationApi.validateEvidence(riskId, evId, status, notes);
        await load();
    };

    const onDelete = async (evId: string) => {
        if (!window.confirm('Delete this evidence?')) return;
        await remediationApi.deleteEvidence(riskId, evId);
        await load();
    };

    const canDelete = (ev: Evidence) =>
        user?.role === 'Administrator' ||
        user?.role === 'Risk Manager' ||
        user?.role === 'Business Owner' ||
        (user?.role === 'Vendor' && ev.uploadedBy._id === user._id);

    return (
        <div className="space-y-4">
            {canUpload && (
                <div>
                    <label className="inline-block">
                        <input type="file" onChange={onUpload} disabled={uploading} className="hidden" />
                        <Button asChild disabled={uploading}>
                            <span>{uploading ? 'Uploading...' : 'Upload Evidence'}</span>
                        </Button>
                    </label>
                </div>
            )}
            {loading && <p>Loading evidence...</p>}
            {!loading && items.length === 0 && <p className="text-sm text-muted-foreground">No evidence uploaded yet.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map(ev => (
                    <Card key={ev._id}>
                        <CardContent className="p-4 space-y-2">
                            <div className="flex justify-between items-start">
                                <div className="truncate">
                                    <a href={ev.fileUrl} target="_blank" rel="noreferrer" className="font-medium underline">{ev.fileName}</a>
                                    <p className="text-xs text-muted-foreground">{ev.evidenceType} · {(ev.fileSize / 1024).toFixed(1)} KB</p>
                                </div>
                                <Badge variant={
                                    ev.validationStatus === 'approved' ? 'default'
                                        : ev.validationStatus === 'rejected' ? 'destructive'
                                            : 'secondary'
                                }>{ev.validationStatus}</Badge>
                            </div>
                            {ev.description && <p className="text-sm">{ev.description}</p>}
                            <p className="text-xs text-muted-foreground">By {ev.uploadedBy?.name}</p>
                            <div className="flex gap-2 pt-2">
                                {canValidate && ev.validationStatus === 'pending' && (
                                    <>
                                        <Button size="sm" onClick={() => onValidate(ev._id, 'approved')}>Approve</Button>
                                        <Button size="sm" variant="destructive" onClick={() => onValidate(ev._id, 'rejected')}>Reject</Button>
                                    </>
                                )}
                                {canDelete(ev) && (
                                    <Button size="sm" variant="outline" onClick={() => onDelete(ev._id)}>Delete</Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/SlaCountdown.tsx frontend/src/components/EvidenceGallery.tsx
git commit -m "feat(frontend): add SLA countdown and evidence gallery components"
```

---

## Task 5.3: RemediationPlanModal and ApprovalModals

**Files:**
- Create: `frontend/src/components/RemediationPlanModal.tsx`
- Create: `frontend/src/components/ApprovalModals.tsx`

- [ ] **Step 1: RemediationPlanModal**

```tsx
import React, { useEffect, useState } from 'react';
import { remediationApi, RemediationTemplate, RemediationStep } from '../services/remediationApi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';

interface Props {
    open: boolean;
    onClose: () => void;
    riskId: string;
    riskTypeId?: string;
    riskCategoryId?: string;
    riskLevel?: string;
    onSubmitted: () => void;
}

export default function RemediationPlanModal({ open, onClose, riskId, riskTypeId, riskCategoryId, riskLevel, onSubmitted }: Props) {
    const [templates, setTemplates] = useState<RemediationTemplate[]>([]);
    const [selectedTemplate, setSelectedTemplate] = useState<string>('');
    const [steps, setSteps] = useState<RemediationStep[]>([{ stepNumber: 1, title: '', description: '' }]);
    const [businessManagerId, setBusinessManagerId] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) return;
        if (riskTypeId && riskCategoryId && riskLevel) {
            remediationApi.suggestTemplates(riskTypeId, riskCategoryId, riskLevel).then(r => setTemplates(r.data || []));
        } else {
            remediationApi.listTemplates().then(r => setTemplates(r.data || []));
        }
    }, [open, riskTypeId, riskCategoryId, riskLevel]);

    const applyTemplate = (id: string) => {
        setSelectedTemplate(id);
        const t = templates.find(x => x._id === id);
        if (t) setSteps(t.remediationSteps.map((s, i) => ({ ...s, stepNumber: i + 1 })));
    };

    const updateStep = (idx: number, field: keyof RemediationStep, val: string) => {
        setSteps(prev => prev.map((s, i) => i === idx ? { ...s, [field]: val } : s));
    };

    const addStep = () => setSteps(prev => [...prev, { stepNumber: prev.length + 1, title: '', description: '' }]);
    const removeStep = (idx: number) => setSteps(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNumber: i + 1 })));

    const submit = async () => {
        if (steps.some(s => !s.title || !s.description)) {
            alert('All steps need a title and description');
            return;
        }
        setSubmitting(true);
        try {
            await remediationApi.submitPlan(riskId, {
                steps,
                templateId: selectedTemplate || undefined,
                businessManagerId: businessManagerId || undefined
            });
            onSubmitted();
            onClose();
        } catch (err: any) {
            alert('Submit failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setSubmitting(false); }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Create Remediation Plan</DialogTitle></DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label>Template (optional)</Label>
                        <select className="w-full border rounded p-2" value={selectedTemplate} onChange={e => applyTemplate(e.target.value)}>
                            <option value="">-- Start from scratch --</option>
                            {templates.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <Label>Business Manager (optional, for escalation)</Label>
                        <Input value={businessManagerId} onChange={e => setBusinessManagerId(e.target.value)} placeholder="User ID" />
                    </div>
                    <div className="space-y-3">
                        <Label>Remediation Steps</Label>
                        {steps.map((s, idx) => (
                            <div key={idx} className="border rounded p-3 space-y-2">
                                <div className="flex gap-2 items-center">
                                    <span className="font-bold">#{s.stepNumber}</span>
                                    <Input placeholder="Title" value={s.title} onChange={e => updateStep(idx, 'title', e.target.value)} />
                                    <Button variant="ghost" onClick={() => removeStep(idx)}>×</Button>
                                </div>
                                <Textarea placeholder="Description" value={s.description} onChange={e => updateStep(idx, 'description', e.target.value)} />
                                <Input placeholder="Estimated effort (e.g., 2 hours)" value={s.estimatedEffort || ''} onChange={e => updateStep(idx, 'estimatedEffort', e.target.value)} />
                            </div>
                        ))}
                        <Button variant="outline" onClick={addStep}>+ Add step</Button>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Plan'}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
```

- [ ] **Step 2: ApprovalModals (plan review + final)**

```tsx
import React, { useState } from 'react';
import { remediationApi } from '../services/remediationApi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';

interface Props { open: boolean; onClose: () => void; riskId: string; stage: 'plan' | 'final'; onDone: () => void; }

export default function ApprovalModals({ open, onClose, riskId, stage, onDone }: Props) {
    const [mode, setMode] = useState<'approve' | 'reject' | 'override'>('approve');
    const [text, setText] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const doSubmit = async () => {
        if (mode === 'override' && text.length < 50) {
            alert('Override reason must be at least 50 characters');
            return;
        }
        if (mode === 'reject' && !text.trim()) {
            alert('Rejection reason required');
            return;
        }
        setSubmitting(true);
        try {
            if (stage === 'plan') {
                if (mode === 'approve') await remediationApi.approvePlan(riskId, text);
                else if (mode === 'reject') await remediationApi.rejectPlan(riskId, text);
                else await remediationApi.overridePlan(riskId, text);
            } else {
                if (mode === 'approve') await remediationApi.finalApprove(riskId, text);
                else if (mode === 'override') await remediationApi.finalApproveOverride(riskId, text);
                else await remediationApi.rejectValidation(riskId, text);
            }
            onDone();
            onClose();
            setText('');
        } catch (err: any) {
            alert('Action failed: ' + (err.response?.data?.error?.message || err.message));
        } finally { setSubmitting(false); }
    };

    const title = stage === 'plan' ? 'Remediation Plan Review' : 'Final Approval';

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent>
                <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <div className="flex gap-2">
                        <Button variant={mode === 'approve' ? 'default' : 'outline'} onClick={() => setMode('approve')}>Approve</Button>
                        <Button variant={mode === 'reject' ? 'default' : 'outline'} onClick={() => setMode('reject')}>Reject</Button>
                        <Button variant={mode === 'override' ? 'default' : 'outline'} onClick={() => setMode('override')}>Override</Button>
                    </div>
                    <div>
                        <Label>{mode === 'override' ? 'Override reason (min 50 chars)' : mode === 'reject' ? 'Rejection reason' : 'Comments (optional)'}</Label>
                        <Textarea value={text} onChange={e => setText(e.target.value)} rows={4} />
                        {mode === 'override' && <p className="text-xs text-muted-foreground">{text.length}/50 characters</p>}
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={doSubmit} disabled={submitting}>Submit</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/RemediationPlanModal.tsx frontend/src/components/ApprovalModals.tsx
git commit -m "feat(frontend): add remediation plan and approval modals"
```

---

## Task 5.4: RiskRemediationTab and RiskDetail integration

**Files:**
- Create: `frontend/src/components/RiskRemediationTab.tsx`
- Modify: `frontend/src/pages/RiskDetail.tsx`

- [ ] **Step 1: RiskRemediationTab**

```tsx
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import SlaCountdown from './SlaCountdown';
import EvidenceGallery from './EvidenceGallery';
import RemediationPlanModal from './RemediationPlanModal';
import ApprovalModals from './ApprovalModals';
import { useAuth } from '../context/AuthContext';
import { remediationApi } from '../services/remediationApi';

interface RiskLite {
    _id: string;
    currentStatus: string;
    riskLevel?: string;
    riskTypeId?: any;
    riskCategoryId?: any;
    remediationDeadline?: string;
    remediationPlanSteps?: Array<{ stepNumber: number; title: string; description: string }>;
    approvalStages?: any;
    escalationHistory?: any[];
}

interface Props { risk: RiskLite; onRefresh: () => void; }

export default function RiskRemediationTab({ risk, onRefresh }: Props) {
    const { user, hasPermission } = useAuth();
    const [planModal, setPlanModal] = useState(false);
    const [approvalStage, setApprovalStage] = useState<'plan' | 'final' | null>(null);

    const isVendor = user?.role === 'Vendor';
    const canManage = hasPermission('risks_manage');
    const canApprove = hasPermission('risks_approve');
    const canEscalateManage = hasPermission('risks_escalate_manage');

    const status = risk.currentStatus;

    const markReady = async () => {
        await remediationApi.readyForValidation(risk._id);
        onRefresh();
    };
    const validate = async () => {
        const notes = prompt('Validation notes:') || '';
        await remediationApi.validate(risk._id, notes);
        onRefresh();
    };
    const escalationApprove = async () => {
        const extend = parseInt(prompt('Extend deadline by (days), 0 for none:') || '0', 10);
        await remediationApi.escalationApprove(risk._id, extend);
        onRefresh();
    };

    return (
        <div className="space-y-4">
            {/* Status banner */}
            <Card>
                <CardHeader><CardTitle>Remediation Status: {status}</CardTitle></CardHeader>
                <CardContent>
                    <SlaCountdown deadline={risk.remediationDeadline} />
                </CardContent>
            </Card>

            {status === 'Escalated' && (
                <Card className="border-red-500">
                    <CardHeader><CardTitle className="text-red-600">Escalated — Business Manager intervention required</CardTitle></CardHeader>
                    <CardContent>
                        {canEscalateManage && (
                            <div className="flex gap-2">
                                <Button onClick={escalationApprove}>Approve continuation</Button>
                                <Button variant="destructive" onClick={async () => {
                                    const r = prompt('Rejection reason:');
                                    if (r) { await remediationApi.escalationReject(risk._id, r); onRefresh(); }
                                }}>Reject and reset plan</Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Plan */}
            <Card>
                <CardHeader><CardTitle>Remediation Plan</CardTitle></CardHeader>
                <CardContent>
                    {risk.remediationPlanSteps && risk.remediationPlanSteps.length > 0 ? (
                        <ol className="space-y-2">
                            {risk.remediationPlanSteps.map(s => (
                                <li key={s.stepNumber} className="border-l-2 border-primary pl-3">
                                    <p className="font-medium">{s.stepNumber}. {s.title}</p>
                                    <p className="text-sm text-muted-foreground">{s.description}</p>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="text-sm text-muted-foreground">No plan yet.</p>}

                    <div className="flex gap-2 mt-4">
                        {canManage && ['Awaiting Remediation Plan', 'Identified', 'Awaiting Vendor Response'].includes(status) && (
                            <Button onClick={() => setPlanModal(true)}>Create/Submit Plan</Button>
                        )}
                        {canApprove && status === 'Remediation Plan Review' && (
                            <Button onClick={() => setApprovalStage('plan')}>Review Plan</Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Approval status cards */}
            {risk.approvalStages?.remediationPlan && (
                <Card>
                    <CardHeader><CardTitle>Plan Approval</CardTitle></CardHeader>
                    <CardContent>
                        <p>Business Owner: {risk.approvalStages.remediationPlan.businessOwner?.approved ? '✓ Approved' : '⏳ Pending'}</p>
                        <p>Risk Manager: {risk.approvalStages.remediationPlan.riskManager?.approved ? '✓ Approved' : '⏳ Pending'}</p>
                        {risk.approvalStages.remediationPlan.overridden?.reason && (
                            <p className="text-sm text-orange-600">Overridden: {risk.approvalStages.remediationPlan.overridden.reason}</p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Evidence */}
            <Card>
                <CardHeader><CardTitle>Evidence</CardTitle></CardHeader>
                <CardContent>
                    <EvidenceGallery
                        riskId={risk._id}
                        canUpload={isVendor && ['Remediation In Progress', 'Escalated'].includes(status)}
                        canValidate={canManage && ['Awaiting Validation'].includes(status)}
                    />
                    {isVendor && status === 'Remediation In Progress' && (
                        <Button className="mt-3" onClick={markReady}>Mark ready for validation</Button>
                    )}
                    {canManage && status === 'Awaiting Validation' && (
                        <div className="flex gap-2 mt-3">
                            <Button onClick={validate}>Validate evidence</Button>
                            <Button variant="destructive" onClick={async () => {
                                const r = prompt('Reason:'); if (r) { await remediationApi.rejectValidation(risk._id, r); onRefresh(); }
                            }}>Reject evidence</Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Final approval */}
            {status === 'Pending Validation' && canApprove && (
                <Card>
                    <CardHeader><CardTitle>Final Approval Required</CardTitle></CardHeader>
                    <CardContent>
                        <Button onClick={() => setApprovalStage('final')}>Review and approve closure</Button>
                    </CardContent>
                </Card>
            )}

            <RemediationPlanModal
                open={planModal}
                onClose={() => setPlanModal(false)}
                riskId={risk._id}
                riskTypeId={risk.riskTypeId?._id || risk.riskTypeId}
                riskCategoryId={risk.riskCategoryId?._id || risk.riskCategoryId}
                riskLevel={risk.riskLevel}
                onSubmitted={onRefresh}
            />
            {approvalStage && (
                <ApprovalModals
                    open={!!approvalStage}
                    onClose={() => setApprovalStage(null)}
                    riskId={risk._id}
                    stage={approvalStage}
                    onDone={onRefresh}
                />
            )}
        </div>
    );
}
```

- [ ] **Step 2: Mount into RiskDetail.tsx**

Find the tab list in `frontend/src/pages/RiskDetail.tsx`. Import at the top:

```tsx
import RiskRemediationTab from '../components/RiskRemediationTab';
```

Add a new tab trigger and content. Locate the existing `<Tabs>` component and add:

```tsx
<TabsTrigger value="remediation">Remediation</TabsTrigger>
```

...alongside the other triggers, and:

```tsx
<TabsContent value="remediation">
    <RiskRemediationTab risk={risk} onRefresh={fetchRisk} />
</TabsContent>
```

...alongside the other TabsContent blocks. (Use whatever local fetch function is used in the file — inspect line 200-300 of RiskDetail.tsx to find the existing refresh call pattern.)

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/RiskRemediationTab.tsx frontend/src/pages/RiskDetail.tsx
git commit -m "feat(frontend): add remediation tab to risk detail"
```

---

## Task 5.5: AdminSLAConfig and RemediationTemplates pages

**Files:**
- Create: `frontend/src/pages/AdminSLAConfig.tsx`
- Create: `frontend/src/pages/RemediationTemplates.tsx`
- Modify: `frontend/src/App.tsx` to register routes

- [ ] **Step 1: AdminSLAConfig**

```tsx
import React, { useEffect, useState } from 'react';
import { remediationApi } from '../services/remediationApi';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';

const LEVELS = ['critical', 'high', 'medium', 'low'] as const;

export default function AdminSLAConfig() {
    const [cfg, setCfg] = useState<any>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        remediationApi.getSla().then(r => setCfg(r.data));
    }, []);

    const setLevelField = (lvl: string, field: string, value: any) => {
        setCfg((prev: any) => ({ ...prev, [lvl]: { ...prev[lvl], [field]: value } }));
    };

    const addReminder = (lvl: string) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: [
                    ...(prev[lvl].reminderSchedule || []),
                    { daysBeforeDeadline: 1, notificationType: 'both', message: '' }
                ]
            }
        }));
    };

    const removeReminder = (lvl: string, idx: number) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: prev[lvl].reminderSchedule.filter((_: any, i: number) => i !== idx)
            }
        }));
    };

    const updateReminder = (lvl: string, idx: number, field: string, value: any) => {
        setCfg((prev: any) => ({
            ...prev,
            [lvl]: {
                ...prev[lvl],
                reminderSchedule: prev[lvl].reminderSchedule.map((r: any, i: number) => i === idx ? { ...r, [field]: value } : r)
            }
        }));
    };

    const save = async () => {
        setSaving(true);
        try {
            await remediationApi.updateSla(cfg);
            alert('Saved');
        } catch (e: any) { alert('Save failed: ' + e.message); }
        finally { setSaving(false); }
    };

    if (!cfg) return <p>Loading...</p>;

    return (
        <div className="p-6 space-y-4 max-w-4xl">
            <h1 className="text-2xl font-bold">Remediation SLA Configuration</h1>
            <Card>
                <CardContent className="p-4 flex items-center gap-3">
                    <Switch checked={cfg.escalationEnabled} onCheckedChange={v => setCfg({ ...cfg, escalationEnabled: v })} />
                    <Label>Escalation enabled globally</Label>
                </CardContent>
            </Card>
            {LEVELS.map(lvl => (
                <Card key={lvl}>
                    <CardHeader><CardTitle className="capitalize">{lvl}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        <div>
                            <Label>Response deadline (days)</Label>
                            <Input type="number" value={cfg[lvl]?.responseDeadlineDays || 0}
                                onChange={e => setLevelField(lvl, 'responseDeadlineDays', parseInt(e.target.value, 10))} />
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch checked={cfg[lvl]?.escalationEnabled !== false}
                                onCheckedChange={v => setLevelField(lvl, 'escalationEnabled', v)} />
                            <Label>Escalation enabled for {lvl}</Label>
                        </div>
                        <div className="space-y-2">
                            <Label>Reminder schedule</Label>
                            {(cfg[lvl]?.reminderSchedule || []).map((r: any, i: number) => (
                                <div key={i} className="flex gap-2 items-center">
                                    <Input type="number" value={r.daysBeforeDeadline} onChange={e => updateReminder(lvl, i, 'daysBeforeDeadline', parseInt(e.target.value, 10))} className="w-24" />
                                    <span>days before</span>
                                    <select value={r.notificationType} onChange={e => updateReminder(lvl, i, 'notificationType', e.target.value)} className="border rounded p-1">
                                        <option value="both">both</option>
                                        <option value="email">email</option>
                                        <option value="in_app">in_app</option>
                                    </select>
                                    <Button variant="ghost" onClick={() => removeReminder(lvl, i)}>×</Button>
                                </div>
                            ))}
                            <Button variant="outline" size="sm" onClick={() => addReminder(lvl)}>+ Add reminder</Button>
                        </div>
                    </CardContent>
                </Card>
            ))}
            <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save SLA Config'}</Button>
        </div>
    );
}
```

- [ ] **Step 2: RemediationTemplates page**

```tsx
import React, { useEffect, useState } from 'react';
import { remediationApi, RemediationTemplate } from '../services/remediationApi';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';

export default function RemediationTemplatesPage() {
    const [items, setItems] = useState<RemediationTemplate[]>([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        setLoading(true);
        try {
            const res = await remediationApi.listTemplates();
            setItems(res.data || []);
        } finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);

    const onDelete = async (id: string) => {
        if (!window.confirm('Deactivate this template?')) return;
        await remediationApi.deleteTemplate(id);
        await load();
    };

    return (
        <div className="p-6 space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Remediation Templates</h1>
            </div>
            {loading && <p>Loading...</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map(t => (
                    <Card key={t._id}>
                        <CardHeader><CardTitle>{t.name}</CardTitle></CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground mb-2">{t.description}</p>
                            <p className="text-xs">Steps: {t.remediationSteps.length} · Used {t.usageCount}x</p>
                            <p className="text-xs">Levels: {t.riskLevels.join(', ')}</p>
                            <div className="flex gap-2 mt-3">
                                <Button variant="outline" size="sm" onClick={() => onDelete(t._id)}>Deactivate</Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
```

- [ ] **Step 3: Register routes in App.tsx**

Open `frontend/src/App.tsx` and add two imports near the other page imports:

```tsx
import AdminSLAConfig from './pages/AdminSLAConfig';
import RemediationTemplatesPage from './pages/RemediationTemplates';
```

Inside the `<Routes>` block (following the pattern used by existing routes like `/users`), add:

```tsx
<Route path="/admin/sla-config" element={<ProtectedRoute><AdminSLAConfig /></ProtectedRoute>} />
<Route path="/remediation-templates" element={<ProtectedRoute><RemediationTemplatesPage /></ProtectedRoute>} />
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/AdminSLAConfig.tsx frontend/src/pages/RemediationTemplates.tsx frontend/src/App.tsx
git commit -m "feat(frontend): add SLA config and remediation templates pages"
```

---

## Task 5.6: Manual verification checklist

- [ ] **Step 1: Start backend and frontend**

```bash
# terminal 1
cd backend && npm run dev
# terminal 2
cd frontend && npm start
```

- [ ] **Step 2: Seed templates and SLA**

```bash
cd backend && node seed/remediationTemplates.js <your-tenant-slug>
```

Expected: Logs `created <template name>` for 7 templates and `default SLA config seeded`.

- [ ] **Step 3: Verify in browser**
  - Log in as Administrator
  - Visit `/admin/sla-config` — verify the 4 level cards load with default values
  - Visit `/remediation-templates` — verify 7 templates listed
  - Open any existing risk → Remediation tab
  - Submit a plan with a template → verify state transitions
  - Approve plan → verify status = Remediation In Progress
  - As vendor user (create one if needed) upload evidence
  - Mark ready for validation → validate → final approve → status = Resolved

- [ ] **Step 4: Run backend smoke test**

```bash
cd backend && node tests/test-remediation-workflow.js
```

Expected: `[PASS]` or `[SKIP]`.

- [ ] **Step 5: Final commit (if any lingering tweaks)**

```bash
git status
# If clean, phase 5 is done
```

---

# Summary Checklist

Use this to track phase completion:

- [ ] **Phase 1** — Models & permissions (Tasks 1.1-1.9)
- [ ] **Phase 2** — Remediation workflow backend (Tasks 2.1-2.2)
- [ ] **Phase 3** — Evidence upload (Tasks 3.1-3.3)
- [ ] **Phase 4** — SLA, notifications, templates, seed (Tasks 4.1-4.8)
- [ ] **Phase 5** — Frontend (Tasks 5.1-5.6)

---

## Notes for Implementers

1. **Permissions parity (memory: `permissions_augment_model.md`).** Tasks 1.7, 1.8, 1.9 must all be completed together. If `AuthGuard.js`, `rolePermissions.js`, and `AuthContext.tsx` drift, Business Managers (or other BOs) will get silently locked out of endpoints.

2. **Dual approval and Administrator role.** The service lets Administrator satisfy both BO and RM slots simultaneously (see `approvePlan` / `finalApprove`). This is deliberate — admins can unblock workflows in small tenants without a dedicated BO+RM pair.

3. **Backward compatibility.** The existing `vendorRespond` / `markReadyForValidation` / `validateAndResolve` methods in `risks/services/risk.service.js` are NOT removed. Existing risks in "Awaiting Vendor Response" / "In Remediation" continue to work. New risks flow through the new states only after a Risk Manager (or admin) creates a remediation plan.

4. **File storage is local only.** The design doc calls for an S3 abstraction — this plan implements local only. When migrating to S3, swap the file write logic in `evidence.service.js` for an S3 client; `fileUrl` storage and API shape do not change.

5. **DbManager imports.** Task 4.2 references `getAllTenants` and `getTenantDbBySlug` from `config/dbManager.js`. Before wiring the cron, verify exact export names. If they differ (e.g., `listTenants()`, `getTenantConnection()`), adapt the cron code to match — do not fabricate exports.

6. **tenantDb middleware.** Several routes reference `req.tenantDb` and `req.tenantId`. Verify these are set by `backend/middleware/tenantDb.js` on the existing risk routes before wiring. If only `req.tenantDb` is set, derive `tenantId` from the JWT claim or the tenant connection's database name.
