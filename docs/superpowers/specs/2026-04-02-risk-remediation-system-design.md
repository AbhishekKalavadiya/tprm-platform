# Risk Remediation System Design Specification

**Date:** 2026-04-02
**Status:** Draft
**Author:** OpenCode AI Assistant
**Related Features:** Risk Register, Vendor Assessment Workflow

---

## 1. Overview

### 1.1 Purpose

Design and implement a comprehensive Risk Remediation system for TPRM tool that enables mature companies to manage complete lifecycle of cybersecurity/IT risk remediation from plan creation through validation and closure.

### 1.2 Scope

This design covers:
- Remediation workflow with multi-layer approval
- SLA-based reminders and escalation
- Remediation templates for common risks
- Evidence collection and validation
- Business Manager role for escalation intervention
- Approval override mechanism for urgent situations
- Notification system (email + in-app)

### 1.3 Target Audience

- **Users:** Small to enterprise companies across all industries
- **Primary Roles:** Risk Manager, Business Owner, Assessor, Administrator, Vendor, Business Manager (new)
- **Risk Types:** Primarily cybersecurity/IT risks
- **Compliance:** Framework-agnostic (SOC 2, ISO 27001, etc.)

---

## 2. Requirements

### 2.1 Functional Requirements

**FR-1:** System shall support a linear remediation workflow with conditional escalation
**FR-2:** Remediation plans shall be creatable by Risk Manager, Assessor, and Administrator
**FR-3:** Remediation plans shall require approval from both Business Owner and Risk Manager
**FR-4:** Remediation validation shall be performed by designated validator (Administrator or Risk Manager) before final approval
**FR-5:** Risk closure shall require approval from both Business Owner and Risk Manager
**FR-6:** System shall support approval override in urgent situations with required justification
**FR-7:** System shall provide pre-built remediation templates for common risks
**FR-8:** Vendors shall be able to upload evidence during remediation
**FR-9:** Evidence validation shall be performed by Administrator or Risk Manager (BO reviews but does not officially validate)
**FR-10:** Both Vendor and Business Owner shall be able to edit/delete evidence
**FR-11:** System shall send automated reminders before SLA deadlines
**FR-12:** System shall automatically escalate risks to Business Manager when SLA deadline passes
**FR-13:** SLA settings shall be configurable by Administrator per risk level
**FR-14:** Administrators shall be able to disable escalation for specific risk levels
**FR-15:** System shall notify stakeholders via email and in-app notifications

### 2.2 Non-Functional Requirements

**NFR-1:** System shall support up to 10,000 concurrent remediation workflows
**NFR-2:** SLA check cron job shall complete within 5 minutes for 1,000 tenants
**NFR-3:** File storage shall be flexible (local filesystem or S3-compatible)
**NFR-4:** Evidence files shall support max 100MB per risk
**NFR-5:** Notifications shall be delivered within 5 minutes of trigger event
**NFR-6:** System shall maintain audit trail for all approvals, overrides, and escalations

---

## 3. Architecture

### 3.1 Workflow State Machine

```
┌─────────────────────────────────────────────────────────────────┐
│                    REMEDIATION WORKFLOW                     │
└─────────────────────────────────────────────────────────────────┘

  Identified (existing)
       ↓ [Admin approves risk]
  Awaiting Remediation Plan
       ↓ [Risk Manager/Assessor/Admin creates plan]
  Remediation Plan Review
       ↓ [Business Owner + Risk Manager approve]
       → [Return to create if rejected]
  Remediation In Progress
       ↓ [Vendor uploads evidence]
       ┌──────────────────────────────────┐
       │  SLA Timer Active (per level)   │
       │  • Critical: 3 days            │
       │  • High: 7 days                 │
       │  • Medium: 14 days               │
       │  • Low: 30 days                 │
       └──────────────────────────────────┘
       ↓ [Send reminders based on schedule]
       ↓ [Timeout → Escalated]
  Escalated
       ↓ [Business Manager intervenes]
       → [Back to Remediation In Progress if approved]
  Awaiting Validation
       ↓ [Admin/Risk Manager validates]
  Pending Validation
       ↓ [Business Owner + Risk Manager approve]
  Resolved (existing)
```

### 3.2 Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React)                      │
├─────────────────────────────────────────────────────────────┤
│  • Risk Detail Page (with remediation tabs)            │
│  • Remediation Plan Form                                │
│  • Evidence Upload Gallery                               │
│  • Approval Modals                                      │
│  • Notification Center                                   │
│  • Admin SLA Configuration Page                         │
│  • Template Management Page                              │
└─────────────────────────────────────────────────────────────┘
                           ↓ API
┌─────────────────────────────────────────────────────────────┐
│                   Backend (Express)                        │
├─────────────────────────────────────────────────────────────┤
│  • Risk Service (workflow logic)                         │
│  • Remediation Template Service                          │
│  • Evidence Service                                      │
│  • Notification Service                                   │
│  • SLA Cron Job                                         │
└─────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────┐
│                     Data Layer                             │
├─────────────────────────────────────────────────────────────┤
│  • MongoDB (Tenant DB)                                  │
│    - Risk (updated)                                     │
│    - RemediationTemplate (new)                            │
│    - RemediationEvidence (new)                             │
│    - User (updated)                                       │
│    - TenantConfig (updated)                               │
│  • File Storage (S3 or Local)                            │
│    - Evidence files                                      │
│    - Template attachments                                  │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Database Schema

### 4.1 New Model: RemediationTemplate

**Location:** `backend/src/modules/risks/models/RemediationTemplate.js`

```javascript
const RemediationTemplateSchema = new mongoose.Schema({
  templateId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  description: {
    type: String,
    maxlength: 1000
  },

  // Categorization
  riskTypeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RiskType',
    required: true
  },
  riskCategoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RiskCategory',
    required: true
  },
  applicableFrameworks: [{
    type: String,
    trim: true
  }],
  riskLevels: [{
    type: String,
    enum: ['Critical', 'High', 'Medium', 'Low']
  }],

  // Remediation content
  remediationSteps: [{
    stepNumber: {
      type: Number,
      required: true
    },
    title: {
      type: String,
      required: true,
      maxlength: 200
    },
    description: {
      type: String,
      required: true,
      maxlength: 2000
    },
    estimatedEffort: {
      type: String,
      maxlength: 100
    },
    responsibilities: [{
      type: String,
      trim: true
    }]
  }],

  // Evidence requirements
  requiredEvidence: [{
    type: {
      type: String,
      required: true,
      enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
    },
    description: {
      type: String,
      required: true,
      maxlength: 500
    },
    examples: [{
      type: String,
      maxlength: 200
    }]
  }],

  // Metadata
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  usageCount: {
    type: Number,
    default: 0
  },
  lastUsedAt: {
    type: Date
  }
}, { timestamps: true });

// Indexes
RemediationTemplateSchema.index({ tenantId: 1, isActive: 1 });
RemediationTemplateSchema.index({ riskTypeId: 1, riskCategoryId: 1 });

module.exports = (db) => {
  if (db.models.RemediationTemplate) {
    return db.models.RemediationTemplate;
  }
  return db.model('RemediationTemplate', RemediationTemplateSchema);
};
```

### 4.2 New Model: RemediationEvidence

**Location:** `backend/src/modules/risks/models/RemediationEvidence.js`

```javascript
const RemediationEvidenceSchema = new mongoose.Schema({
  evidenceId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  riskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Risk',
    required: true,
    index: true
  },

  // Evidence details
  evidenceType: {
    type: String,
    required: true,
    enum: ['screenshot', 'document', 'config_file', 'certificate', 'log', 'other']
  },
  fileName: {
    type: String,
    required: true,
    trim: true
  },
  fileUrl: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true  // in bytes
  },
  mimeType: {
    type: String,
    required: true
  },

  // Context
  description: {
    type: String,
    maxlength: 1000
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Validation
  isValidated: {
    type: Boolean,
    default: false,
    index: true
  },
  validatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  validatedAt: {
    type: Date
  },
  validationNotes: {
    type: String,
    maxlength: 2000
  },

  // Reference to remediation step
  remediationStepIndex: {
    type: Number
  },

  // Soft delete
  isDeleted: {
    type: Boolean,
    default: false,
    index: true
  },
  deletedAt: {
    type: Date
  },
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

// Indexes
RemediationEvidenceSchema.index({ riskId: 1, isDeleted: 1 });
RemediationEvidenceSchema.index({ uploadedBy: 1 });
RemediationEvidenceSchema.index({ isValidated: 1 });

module.exports = (db) => {
  if (db.models.RemediationEvidence) {
    return db.models.RemediationEvidence;
  }
  return db.model('RemediationEvidence', RemediationEvidenceSchema);
};
```

### 4.3 Updated Model: Risk

**Location:** `backend/src/modules/risks/models/Risk.js` (add to existing schema)

```javascript
// Add to existing RiskSchema

// -------------------------------------------------------------------------
// Remediation Workflow
// -------------------------------------------------------------------------

remediationStartDate: {
  type: Date,
  index: true
},

remediationDeadline: {
  type: Date,
  index: true
},

businessManagerId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User'
},

slaConfig: {
  riskLevel: {
    type: String,
    enum: ['Critical', 'High', 'Medium', 'Low']
  },
  deadlineDays: {
    type: Number
  }
},

approvalStages: {
  remediationPlan: {
    businessOwner: {
      approved: {
        type: Boolean,
        default: false
      },
      approvedAt: {
        type: Date
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      comments: {
        type: String,
        maxlength: 2000
      }
    },
    riskManager: {
      approved: {
        type: Boolean,
        default: false
      },
      approvedAt: {
        type: Date
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      comments: {
        type: String,
        maxlength: 2000
      }
    },
    overridden: {
      overriddenBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      overriddenAt: {
        type: Date
      },
      reason: {
        type: String,
        maxlength: 2000
      }
    }
  },
  finalApproval: {
    businessOwner: {
      approved: {
        type: Boolean,
        default: false
      },
      approvedAt: {
        type: Date
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      comments: {
        type: String,
        maxlength: 2000
      }
    },
    riskManager: {
      approved: {
        type: Boolean,
        default: false
      },
      approvedAt: {
        type: Date
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      comments: {
        type: String,
        maxlength: 2000
      }
    },
    overridden: {
      overriddenBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      overriddenAt: {
        type: Date
      },
      reason: {
        type: String,
        maxlength: 2000
      }
    }
  }
}
```

### 4.4 Updated Risk.currentStatus Enum

```javascript
// Update existing enum in RiskSchema
currentStatus: {
  type: String,
  enum: [
    'Identified',
    'Under Assessment',
    'Awaiting Vendor Response',
    'In Remediation',
    'Pending Validation',
    'Resolved',
    'Accepted',
    'Closed',
    'Reopened',
    // NEW REMEDIATION STATES
    'Awaiting Remediation Plan',
    'Remediation Plan Review',
    'Remediation In Progress',
    'Escalated',
    'Awaiting Validation',
    'Pending Validation'
  ],
  default: 'Identified',
  index: true
}
```

**State Clarifications:**
- "Remediation Rejected" was removed from final enum (kept for backward compatibility if needed)
- "Awaiting Vendor Response" is used for evidence upload (vendor responds to risk)
- "Remediation In Progress" replaces "In Remediation" to be more specific
- "Awaiting Validation" = Vendor has submitted evidence, waiting for Admin/RM validation
- "Pending Validation" = Evidence validated, waiting for BO+RM final approval
- Validation is separate from final approval (two-step process)
- Validation Rejection: When Admin/RM rejects evidence, status returns to "Remediation In Progress" for vendor to submit additional evidence

### 4.5 Business Manager Assignment Mechanism

**Assignment Process:**

1. **Initial Assignment:** When risk enters "Remediation In Progress" state, if Business Manager field is empty, Risk Manager can assign a Business Manager
2. **Manual Reassignment:** Risk Manager/Admin can change Business Manager at any time during remediation
3. **Auto-assignment (Optional):** Can be enabled per tenant to auto-assign based on risk category/type mapping
4. **Escalation Context:** Business Manager only receives notifications for risks they are assigned to

**Assignment Fields on Risk Model:**
- `businessManagerId` (ObjectId reference to User)
- Assigned by Risk Manager/Admin during risk creation or plan approval

**Assignment UI:**
- Business Manager dropdown in remediation plan form
- "Assign Business Manager" button available when risk in "Remediation In Progress" state
- Display current Business Manager name on risk detail page

**Note:** Auto-assignment feature removed from scope. Business Manager must be assigned manually by Risk Manager/Admin during remediation plan creation or while risk is in "Remediation In Progress" state.

### 4.6 Updated Model: User

**Location:** `backend/src/modules/access_control/models/User.js` (add to existing schema)

```javascript
// Update role enum
role: {
  type: String,
  required: true,
  enum: [
    'Administrator',
    'Collaborator',
    'Reviewer',
    'Assessor',
    'Business Owner',
    'Vendor',
    'Risk Manager',
    'Auditor',
    // NEW ROLE
    'Business Manager'
  ],
  index: true
},

// Add notification preferences
notificationPreferences: {
  email: {
    enabled: {
      type: Boolean,
      default: true
    },
    riskRemediation: {
      type: Boolean,
      default: true
    },
    slaReminders: {
      type: Boolean,
      default: true
    },
    escalation: {
      type: Boolean,
      default: true
    },
    evidence: {
      type: Boolean,
      default: true
    }
  },
  inApp: {
    enabled: {
      type: Boolean,
      default: true
    },
    riskRemediation: {
      type: Boolean,
      default: true
    },
    slaReminders: {
      type: Boolean,
      default: true
    },
    escalation: {
      type: Boolean,
      default: true
    },
    evidence: {
      type: Boolean,
      default: true
    }
  },
  frequency: {
    type: String,
    enum: ['immediate', 'daily', 'weekly'],
    default: 'immediate'
  }
}
```

### 4.6 Updated Model: TenantConfig

**Location:** `backend/src/modules/shared/models/TenantConfig.js` (add to existing schema)

```javascript
// Add SLA configuration
remediationSLA: {
  escalationEnabled: {
    type: Boolean,
    default: true
  },

  // SLA per risk level
  critical: {
    responseDeadlineDays: {
      type: Number,
      default: 3
    },
    reminderSchedule: [{
      daysBeforeDeadline: {
        type: Number,
        required: true
      },
      notificationType: {
        type: String,
        enum: ['email', 'in_app', 'both'],
        default: 'both'
      },
      message: {
        type: String,
        maxlength: 500
      }
    }],
    escalationEnabled: {
      type: Boolean,
      default: true
    }
  },
  high: {
    responseDeadlineDays: {
      type: Number,
      default: 7
    },
    reminderSchedule: [{
      daysBeforeDeadline: {
        type: Number,
        required: true
      },
      notificationType: {
        type: String,
        enum: ['email', 'in_app', 'both'],
        default: 'both'
      },
      message: {
        type: String,
        maxlength: 500
      }
    }],
    escalationEnabled: {
      type: Boolean,
      default: true
    }
  },
  medium: {
    responseDeadlineDays: {
      type: Number,
      default: 14
    },
    reminderSchedule: [{
      daysBeforeDeadline: {
        type: Number,
        required: true
      },
      notificationType: {
        type: String,
        enum: ['email', 'in_app', 'both'],
        default: 'both'
      },
      message: {
        type: String,
        maxlength: 500
      }
    }],
    escalationEnabled: {
      type: Boolean,
      default: true
    }
  },
  low: {
    responseDeadlineDays: {
      type: Number,
      default: 30
    },
    reminderSchedule: [{
      daysBeforeDeadline: {
        type: Number,
        required: true
      },
      notificationType: {
        type: String,
        enum: ['email', 'in_app', 'both'],
        default: 'both'
      },
      message: {
        type: String,
        maxlength: 500
      }
    }],
    escalationEnabled: {
      type: Boolean,
      default: true
    }
  },

  escalationNotificationType: {
    type: String,
    enum: ['email', 'in_app', 'both'],
    default: 'both'
  }
}
```

---

## 5. API Endpoints

### 5.1 Remediation Template Endpoints

**Base Path:** `/api/remediation-templates`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| GET | `/` | List all templates (filtered by type/category) | `risks_view` |
| GET | `/:id` | Get template by ID | `risks_view` |
| POST | `/` | Create new template | `risks_manage` |
| PUT | `/:id` | Update template | `risks_manage` |
| DELETE | `/:id` | Soft delete template | `risks_manage` |
| POST | `/suggest` | Get template suggestions for a risk | `risks_view` |

### 5.2 Evidence Endpoints

**Base Path:** `/api/risks/:riskId/evidence`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| GET | `/` | List all evidence for a risk | `risks_view` |
| POST | `/` | Upload new evidence | `risks_respond` (vendor) or `risks_manage` |
| PUT | `/:evidenceId` | Update evidence metadata | `risks_respond` or `risks_manage` |
| DELETE | `/:evidenceId` | Soft delete evidence | `risks_respond` or `risks_manage` |
| POST | `/:evidenceId/validate` | Validate evidence | `risks_manage` |

### 5.3 Remediation Workflow Endpoints

**Base Path:** `/api/risks/:riskId`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| POST | `/remediation-plan` | Create/submit remediation plan | `risks_manage` |
| POST | `/remediation-plan/approve` | Approve remediation plan | `risks_approve` |
| POST | `/remediation-plan/approve-override` | Override approval | `risks_override_approve` |
| POST | `/remediation-plan/reject` | Reject remediation plan | `risks_manage` |
| POST | `/ready-for-validation` | Mark ready for validation | `risks_respond` |

### 5.4 Escalation Endpoints

**Base Path:** `/api/risks/:riskId/escalation`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| POST | `/approve` | Approve during escalation | `risks_escalate_manage` |
| POST | `/reject` | Reject and ask for new plan | `risks_escalate_manage` |
| POST | `/extend` | Extend deadline | `risks_escalate_manage` |

### 5.5 SLA Configuration Endpoints

**Base Path:** `/api/admin/remediation-sla`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| GET | `/` | Get current SLA configuration | `admin` |
| PUT | `/` | Update SLA configuration | `admin` |
| POST | `/test` | Send test reminders | `admin` |

### 5.6 API Error Response Format

**Standard Error Response Structure:**

```javascript
{
  "success": false,
  "error": {
    "code": "RISK_NOT_FOUND",
    "message": "Risk with specified ID does not exist",
    "details": {
      "riskId": "string"
    }
  }
}
```

**Common Error Codes:**

| Code | HTTP Status | Description |
|------|-------------|-------------|
| RISK_NOT_FOUND | 404 | Risk does not exist or access denied |
| INVALID_STATE_TRANSITION | 400 | Cannot transition from current state to requested state |
| PERMISSION_DENIED | 403 | User lacks required permission |
| VALIDATION_FAILED | 400 | Request validation failed (e.g., missing required fields) |
| FILE_TOO_LARGE | 413 | Uploaded file exceeds size limit |
| INVALID_FILE_TYPE | 400 | File type not allowed |
| SLA_CONFIG_INVALID | 400 | SLA configuration invalid |
| APPROVAL_OVERRIDE_REJECTED | 400 | Override reason too short (< 50 chars) |
| DUPLICATE_RESOURCE | 409 | Resource already exists |
| RATE_LIMIT_EXCEEDED | 429 | Too many requests |

**Success Response Format:**

```javascript
{
  "success": true,
  "data": {
    // Response data varies by endpoint
  }
}
```

**Base Path:** `/api/admin/remediation-sla`

| Method | Endpoint | Description | Permissions |
|---------|-----------|-------------|--------------|
| GET | `/` | Get current SLA configuration | `admin` |
| PUT | `/` | Update SLA configuration | `admin` |
| POST | `/test` | Send test reminders | `admin` |

---

## 6. UI Components

### 6.1 Risk Detail Page - Remediation Tab

**Location:** `frontend/src/components/RiskRemediationTab.tsx`

**Features:**
- Display current remediation status
- Show SLA deadline and countdown
- Approval status cards (plan review + final approval)
- Evidence gallery
- Upload evidence button (for vendors)
- Validate evidence buttons (for BO/Risk Manager)
- Override approval button (if has permission)
- Escalation banner (if escalated)

### 6.2 Remediation Plan Form Modal

**Location:** `frontend/src/components/RemediationPlanModal.tsx`

**Features:**
- Template selector with search
- Template preview
- Manual plan creation
- Edit template steps
- Add custom evidence requirements
- Submit for approval
- Save as draft

### 6.3 Approval Modals

**Location:** `frontend/src/components/ApprovalModals.tsx`

**Two modals:**

1. **Remediation Plan Review Modal**
   - Display plan details
   - Approve button (requires both BO + RM)
   - Reject button with reason field
   - Override button (with required reason, min 50 chars)

2. **Final Approval Modal**
   - Display validation summary
   - Evidence review gallery
   - Residual risk assessment
   - Approve & Close button
   - Request Re-validation button
   - Override button

### 6.4 Evidence Upload Gallery

**Location:** `frontend/src/components/EvidenceGallery.tsx`

**Features:**
- Grid view of all evidence
- Preview modal for each file
- Edit description (both Vendor and BO)
- Delete evidence (both Vendor and BO)
- Validation status badges
- Batch approve/reject actions (for BO)

### 6.5 Admin SLA Configuration Page

**Location:** `frontend/src/pages/AdminSLAConfig.tsx`

**Features:**
- Per risk level configuration cards
- Response deadline input (days)
- Reminder schedule management (add/remove rows)
- Escalation enable/disable toggle per level
- Test reminder functionality
- Preview timeline

### 6.6 Notification Center

**Location:** `frontend/src/components/NotificationCenter.tsx`

**Features:**
- Notification bell with unread count
- Filter by type (All, Unread, Remediation)
- Mark as read functionality
- Mark all as read
- Navigate to relevant risk on click
- Notification preferences link

### 6.7 Template Management Page

**Location:** `frontend/src/pages/RemediationTemplates.tsx`

**Features:**
- List view of all templates
- Create new template
- Edit existing template
- Deactivate (soft delete) template
- Duplicate template
- Usage count tracking
- Filter by risk type/category

---

## 7. Notification System

### 7.1 Notification Types

| Type | Trigger | Recipients |
|-------|----------|------------|
| `plan_approval_required` | Plan submitted for review | Business Owner, Risk Manager |
| `plan_approved` | Plan approved by both | Risk Manager/Assessor/Admin (creator), Vendor |
| `plan_rejected` | Plan rejected | Risk Manager/Assessor/Admin (creator) |
| `sla_reminder` | Reminder deadline reached | Vendor |
| `escalation_bm` | Risk escalated to Business Manager | Business Manager |
| `escalation_vendor` | Risk escalated to Business Manager | Vendor, Business Owner |
| `evidence_uploaded` | New evidence uploaded | Business Owner |
| `validation_requested` | Ready for validation | Admin, Risk Manager |
| `final_approval_required` | Ready for final approval | Business Owner, Risk Manager |
| `risk_resolved` | Risk closed | All stakeholders |
| `override_used` | Approval override used | Risk Manager, Administrator (auditors) |

### 7.2 Email Templates

**Location:** `backend/src/modules/risks/templates/email-templates.js`

**Templates to implement:**
1. Plan Review Required
2. Plan Approved
3. Plan Rejected
4. SLA Reminder (3 days, 1 day, etc.)
5. Escalation to Business Manager
6. Escalation to Vendor
7. Evidence Uploaded
8. Validation Requested
9. Final Approval Required
10. Risk Resolved
11. Approval Override Used

### 7.3 In-App Notification Model

**Location:** `backend/src/modules/risks/models/Notification.js` (new)

```javascript
const NotificationSchema = new mongoose.Schema({
  notificationId: String,
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: ['plan_approval_required', 'plan_approved', 'plan_rejected',
            'sla_reminder', 'escalation_bm', 'escalation_vendor',
            'evidence_uploaded', 'validation_requested', 'final_approval_required',
            'risk_resolved', 'override_used']
  },
  riskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Risk'
  },
  riskTitle: String,
  message: String,
  actionUrl: String,
  read: {
    type: Boolean,
    default: false,
    index: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
}, { timestamps: false });

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
```

---

## 8. Email Service Configuration

### 7.1 Environment Variables

**Required for Email Sending:**

```bash
# Email Service Provider (choose one)
EMAIL_SERVICE=nodemailer        # or sendgrid, ses, mailgun

# SMTP Configuration (for nodemailer)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# SendGrid Configuration (if using sendgrid)
SENDGRID_API_KEY=SG.xxxxxxxx
SENDGRID_FROM=noreply@yourdomain.com

# AWS SES Configuration (if using SES)
AWS_ACCESS_KEY_ID=AKIAXXXXX
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxx
AWS_REGION=us-east-1
SES_FROM=noreply@yourdomain.com

# Email Templates Directory
EMAIL_TEMPLATES_DIR=backend/src/modules/risks/templates
```

### 7.2 Email Service Implementation

**Location:** `backend/src/shared/services/emailService.js`

```javascript
const sendEmail = async (to, subject, htmlBody, textBody) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_SECURE,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject,
    html: htmlBody,
    text: textBody
  });
};
```

### 7.3 Template Rendering

**Use Handlebars or EJS for dynamic content:**

```javascript
const renderTemplate = (templateName, data) => {
  const template = fs.readFileSync(
    `${process.env.EMAIL_TEMPLATES_DIR}/${templateName}.hbs`,
    'utf-8'
  );
  const compiledTemplate = Handlebars.compile(template);
  return compiledTemplate(data);
};
```

---

## 10. Notification System

### 10.1 Notification Types

| Type | Trigger | Recipients |
|-------|----------|------------|
| `plan_approval_required` | Plan submitted for review | Business Owner, Risk Manager |
| `plan_approved` | Plan approved by both | Risk Manager/Assessor/Admin (creator), Vendor |
| `plan_rejected` | Plan rejected | Risk Manager/Assessor/Admin (creator) |
| `sla_reminder` | Reminder deadline reached | Vendor |
| `escalation_bm` | Risk escalated to Business Manager | Business Manager |
| `escalation_vendor` | Risk escalated to Business Manager | Vendor, Business Owner |
| `evidence_uploaded` | New evidence uploaded | Business Owner |
| `validation_requested` | Ready for validation | Admin, Risk Manager |
| `final_approval_required` | Ready for final approval | Business Owner, Risk Manager |
| `risk_resolved` | Risk closed | All stakeholders |
| `override_used` | Approval override used | Risk Manager, Administrator (auditors) |

### 10.2 Email Templates

**Location:** `backend/src/modules/risks/templates/email-templates.js`

**Templates to implement:**
1. Plan Review Required
2. Plan Approved
3. Plan Rejected
4. SLA Reminder (3 days, 1 day, etc.)
5. Escalation to Business Manager
6. Escalation to Vendor
7. Evidence Uploaded
8. Validation Requested
9. Final Approval Required
10. Risk Resolved
11. Approval Override Used

### 10.3 In-App Notification Model

**Location:** `backend/src/modules/risks/models/Notification.js` (new)

```javascript
const NotificationSchema = new mongoose.Schema({
  notificationId: String,
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: ['plan_approval_required', 'plan_approved', 'plan_rejected',
            'sla_reminder', 'escalation_bm', 'escalation_vendor',
            'evidence_uploaded', 'validation_requested', 'final_approval_required',
            'risk_resolved', 'override_used']
  },
  riskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Risk'
  },
  riskTitle: String,
  message: String,
  actionUrl: String,
  read: {
    type: Boolean,
    default: false,
    index: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
}, { timestamps: false });

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
```

---

## 9. SLA and Escalation Logic

### 9.1 SLA Calculation

**Function:** `getRemediationDeadline(risk, tenantSLA)`

```javascript
const getRemediationDeadline = (risk, tenantSLA) => {
  const sla = tenantSLA[risk.riskLevel.toLowerCase()];
  const deadlineDays = sla.responseDeadlineDays;

  const deadline = new Date(risk.remediationStartDate);
  deadline.setDate(deadline.getDate() + deadlineDays);

  return {
    deadlineDate: deadline,
    deadlineDays: deadlineDays,
    riskLevel: risk.riskLevel
  };
};
```

### 9.2 Escalation Check

**Function:** `shouldEscalate(risk, tenantSLA)`

```javascript
const shouldEscalate = (risk, tenantSLA) => {
  // Check if escalation is enabled globally
  if (!tenantSLA.escalationEnabled) return false;

  // Check if escalation is enabled for this risk level
  const levelConfig = tenantSLA[risk.riskLevel.toLowerCase()];
  if (!levelConfig.escalationEnabled) return false;

  // Check if deadline passed
  const now = new Date();
  const deadline = new Date(risk.remediationDeadline);
  return now >= deadline;
};
```

### 9.3 Reminder Check

**Function:** `checkReminders(risk, tenantSLA)`

```javascript
const checkReminders = (risk, tenantSLA) => {
  const levelConfig = tenantSLA[risk.riskLevel.toLowerCase()];
  const now = new Date();
  const deadline = new Date(risk.remediationDeadline);

  const daysRemaining = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));

  const remindersToSend = levelConfig.reminderSchedule.filter(reminder => {
    return reminder.daysBeforeDeadline === daysRemaining;
  });

  return remindersToSend;
};
```

### 9.4 Cron Job Implementation

**Location:** `backend/src/modules/risks/jobs/remediationSLACheck.js`

**Schedule:** Daily at 00:00 UTC

```javascript
const checkSLA = async () => {
  try {
    // Get all tenants with SLA configured
    const tenants = await TenantConfig.find({ 'remediationSLA.escalationEnabled': true });

    for (const tenant of tenants) {
      // Get tenant database connection
      const tenantDb = getTenantDB(tenant.slug);
      const Risk = tenantDb.models.Risk;

      // Find risks in Remediation In Progress
      const risks = await Risk.find({
        currentStatus: 'Remediation In Progress',
        isDeleted: false
      });

      for (const risk of risks) {
        const levelConfig = tenant.remediationSLA[risk.riskLevel.toLowerCase()];

        // Check and send reminders
        const reminders = checkReminders(risk, tenant.remediationSLA);
        for (const reminder of reminders) {
          await sendReminder(risk, reminder);
          await logReminderSent(risk._id, reminder.daysBeforeDeadline);
        }

        // Check escalation
        if (shouldEscalate(risk, tenant.remediationSLA)) {
          await escalateRisk(risk, tenant);
        }
      }
    }

    console.log('SLA check completed successfully');
  } catch (error) {
    console.error('SLA check failed:', error);
  }
};

const escalateRisk = async (risk, tenant) => {
  // Change status
  risk.currentStatus = 'Escalated';
  await risk.save();

  // Create status history
  await createStatusHistory(risk._id, {
    fromStatus: 'Remediation In Progress',
    toStatus: 'Escalated',
    changedBy: 'System',
    reason: 'Vendor did not respond within SLA deadline',
    changeType: 'escalation'
  });

  // Notify Business Manager
  if (!risk.businessManagerId) {
    console.error(`No Business Manager assigned to risk ${risk.riskId}, skipping escalation notification`);
    return;
  }
  
  await sendNotification({
    type: 'escalation_bm',
    userId: risk.businessManagerId,
    riskId: risk._id,
    message: `Vendor ${risk.vendorId.name} has not responded to risk ${risk.riskId}`,
    actionUrl: `/risks/${risk._id}`
  });

  // Notify Vendor
  await sendNotification({
    type: 'escalation_vendor',
    userId: risk.vendorContactId,
    riskId: risk._id,
    message: `Your response to risk ${risk.riskId} has been escalated to Business Manager`,
    actionUrl: `/risks/${risk._id}`
  });

  console.log(`Risk ${risk.riskId} escalated to Business Manager`);
};
```

---

## 11. File Storage Strategy

### 11.1 Storage Interface

**Location:** `backend/src/shared/services/fileStorage.js`

```javascript
class FileStorageService {
  constructor() {
    this.storageType = process.env.FILE_STORAGE_TYPE || 'local'; // 'local' or 's3'
  }

  async uploadFile(file, riskId, userId, tenantId) {
    if (this.storageType === 's3') {
      return this.uploadToS3(file, riskId, userId, tenantId);
    } else {
      return this.uploadToLocal(file, riskId, userId, tenantId);
    }
  }

  async uploadToS3(file, riskId, userId, tenantId) {
    const s3 = new AWS.S3();
    const key = `tenants/${tenantId}/risks/${riskId}/evidence/${file.originalname}`;

    await s3.putObject({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype
    }).promise();

    return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
  }

  async uploadToLocal(file, riskId, userId, tenantId) {
    const uploadPath = `uploads/tenants/${tenantId}/risks/${riskId}/evidence/`;
    const filePath = path.join(uploadPath, file.originalname);

    await fs.promises.mkdir(uploadPath, { recursive: true });
    await fs.promises.writeFile(filePath, file.buffer);

    return `/uploads/${tenantId}/risks/${riskId}/evidence/${file.originalname}`;
  }

  async deleteFile(fileUrl) {
    if (this.storageType === 's3') {
      await this.deleteFromS3(fileUrl);
    } else {
      await this.deleteFromLocal(fileUrl);
    }
  }
}
```

### 11.2 File Size Limits

| File Type | Max Size | Reason |
|-----------|-----------|---------|
| Images (screenshot) | 5MB | Prevent abuse, fast upload |
| Documents (PDF, DOCX) | 25MB | Typical doc size |
| Config files (JSON, XML, TXT) | 1MB | Small by nature |
| Other | 25MB | Default limit |
| **Total per risk** | **100MB** | Storage management |

### 11.3 File Type Validation

**Allowed Types:**
- Images: jpg, jpeg, png, gif, webp
- Documents: pdf, doc, docx, txt
- Config: json, xml, yaml, yml
- Logs: log, txt
- Certificates: pem, cer, crt

**Validation Logic:**
```javascript
const ALLOWED_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain', 'application/json', 'text/xml', 'application/xml', 'text/yaml',
  'application/yaml', 'application/x-x509-ca-cert', 'application/pkix-cert'
];

const validateFileType = (mimeType) => {
  return ALLOWED_TYPES.includes(mimeType);
};
```

---

## 12. Security & Access Control

### 12.1 Role Permissions

**Update to:** `backend/config/rolePermissions.js`

```javascript
{
  'Business Manager': {
    'risks_escalate_manage': 'Intervene in escalated risks',
    'risks_view': 'View risk details'
  },
  'Risk Manager': {
    'risks_manage': 'Create and manage risks',
    'risks_view': 'View risk details',
    'risks_approve': 'Approve risks and remediation plans',
    'risks_override_approve': 'Override multi-layer approvals (requires reason)',
    'risks_respond': 'Respond to vendor communications'
  },
  'Administrator': {
    'risks_manage': 'Create and manage risks',
    'risks_view': 'View risk details',
    'risks_approve': 'Approve risks and remediation plans',
    'risks_override_approve': 'Override multi-layer approvals (requires reason)',
    'risks_respond': 'Respond to vendor communications'
  }
}
```

### 12.2 Evidence Access Control

**Rules:**
- **Vendor:** Can upload evidence to their own risks, can edit/delete their own uploads
- **Business Owner:** Can view all evidence for risks they own, can validate, can edit/delete
- **Risk Manager/Admin:** Can view all evidence for any risk, can validate, can edit/delete
- **Business Manager:** Can view all evidence for escalated risks, read-only
- **Other roles:** Read-only view if have `risks_view` permission

**Middleware:** `backend/middleware/evidenceAccessControl.js`

```javascript
const checkEvidenceAccess = async (req, res, next) => {
  const evidence = await RemediationEvidence.findById(req.params.evidenceId);
  const risk = await Risk.findById(evidence.riskId);
  const user = req.user;

  // Vendor: Only their own uploads
  if (user.role === 'Vendor') {
    if (evidence.uploadedBy.toString() !== user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
  }

  // Business Manager: Only escalated risks
  if (user.role === 'Business Manager') {
    if (risk.currentStatus !== 'Escalated') {
      return res.status(403).json({ message: 'Access denied' });
    }
  }

  next();
};
```

### 12.3 Audit Trail

**All audit actions logged:**
- Remediation plan created
- Plan approval (both approvers)
- Plan rejection
- Approval override (with reason)
- Evidence uploaded
- Evidence edited/deleted
- Evidence validated
- Escalation triggered
- Risk resolved
- Business Manager intervention

**Location:** `backend/src/shared/services/auditLogger.js`

```javascript
const logRemediationAction = async (action, userId, riskId, details) => {
  const AuditLog = db.models.AuditLog;

  await AuditLog.create({
    userId,
    action,
    resourceType: 'Risk',
    resourceId: riskId,
    description: details,
    previousState: null,
    newState: details,
    isSuccess: true
  });
};
```

---

## 13. Pre-Seeded Data

### 13.1 Default SLA Configuration

**Applied to all new tenants:**

```javascript
const defaultSLAConfig = {
  escalationEnabled: true,
  critical: {
    responseDeadlineDays: 3,
    reminderSchedule: [
      { daysBeforeDeadline: 1, notificationType: 'both', message: 'Default 1-day reminder' }
    ],
    escalationEnabled: true
  },
  high: {
    responseDeadlineDays: 7,
    reminderSchedule: [
      { daysBeforeDeadline: 3, notificationType: 'both', message: 'Default 3-day reminder' },
      { daysBeforeDeadline: 1, notificationType: 'both', message: 'Default 1-day reminder' }
    ],
    escalationEnabled: true
  },
  medium: {
    responseDeadlineDays: 14,
    reminderSchedule: [
      { daysBeforeDeadline: 7, notificationType: 'both', message: 'Default 7-day reminder' },
      { daysBeforeDeadline: 1, notificationType: 'both', message: 'Default 1-day reminder' }
    ],
    escalationEnabled: true
  },
  low: {
    responseDeadlineDays: 30,
    reminderSchedule: [
      { daysBeforeDeadline: 7, notificationType: 'both', message: 'Default 7-day reminder' },
      { daysBeforeDeadline: 1, notificationType: 'both', message: 'Default 1-day reminder' }
    ],
    escalationEnabled: true
  },
  escalationNotificationType: 'both'
};
```

### 13.2 Default Remediation Templates

**Location:** `backend/seed/remediationTemplates.js`

**Templates to seed:**

1. **Multi-Factor Authentication Implementation**
   - Risk Types: Authentication, Access Control
   - Steps: Enable MFA, Configure authenticator app, Test login, Document process
   - Evidence: Screenshot of MFA settings, Test login video

2. **TLS 1.2+ Configuration**
   - Risk Types: Network Security, Encryption
   - Steps: Audit current config, Update TLS settings, Test connectivity, Verify certificates
   - Evidence: Screenshot of TLS config, Certificate export

3. **Data Encryption at Rest**
   - Risk Types: Data Protection, Encryption
   - Steps: Identify sensitive data, Select encryption method, Implement encryption, Test decryption
   - Evidence: Encryption config screenshot, Test results document

4. **Regular Security Patching**
   - Risk Types: Vulnerability Management, Patch Management
   - Steps: Create patch schedule, Implement patches, Verify installation, Document exceptions
   - Evidence: Patch installation logs, System scan results

5. **Access Control Review**
   - Risk Types: Access Control, IAM
   - Steps: Export user list, Review access rights, Remove inactive users, Update policies
   - Evidence: Updated user list document, Policy screenshot

6. **Incident Response Plan**
   - Risk Types: Incident Management
   - Steps: Create response team, Define escalation paths, Document procedures, Conduct drill
   - Evidence: Incident response document, Drill attendance report

7. **Data Backup Testing**
   - Risk Types: Data Protection, Business Continuity
   - Steps: Schedule backup test, Perform restoration, Verify data integrity, Document results
   - Evidence: Test report screenshots, Restoration verification log

---

## 14. Implementation Phases

### Phase 1: Core Infrastructure (Weeks 1-2)

**Backend:**
- [ ] Create RemediationTemplate model
- [ ] Create RemediationEvidence model
- [ ] Update Risk model with new fields
- [ ] Update User model with Business Manager role
- [ ] Update User model with notification preferences
- [ ] Update TenantConfig model with SLA config
- [ ] Create Notification model
- [ ] Create file storage service interface
- [ ] Update permissions configuration

**Frontend:**
- [ ] Create notification center component
- [ ] Add notification bell to header
- [ ] Create template management page skeleton

### Phase 2: Remediation Workflow (Weeks 3-4)

**Backend:**
- [ ] Implement create remediation plan endpoint
- [ ] Implement plan approval endpoints (approve, reject, override)
- [ ] Implement plan review state transitions
- [ ] Create status history service for remediation
- [ ] Implement evidence upload endpoints
- [ ] Implement evidence validation endpoints

**Frontend:**
- [ ] Create remediation plan form modal
- [ ] Add remediation tab to risk detail page
- [ ] Create approval modals (plan review + final approval)
- [ ] Create evidence upload gallery
- [ ] Add approval status cards to risk detail

### Phase 3: SLA and Escalation (Weeks 5-6)

**Backend:**
- [ ] Implement SLA calculation functions
- [ ] Implement reminder check logic
- [ ] Implement escalation logic
- [ ] Create SLA check cron job
- [ ] Implement Business Manager escalation endpoints
- [ ] Create SLA configuration endpoints

**Frontend:**
- [ ] Create admin SLA configuration page
- [ ] Add SLA deadline display to risk detail
- [ ] Add escalation banner to risk detail
- [ ] Add Business Manager intervention UI

### Phase 4: Templates and Seeding (Weeks 7-8)

**Backend:**
- [ ] Implement template CRUD endpoints
- [ ] Implement template suggestion endpoint
- [ ] Create template seeding script
- [ ] Create SLA default seeding script
- [ ] Implement notification sending service
- [ ] Create email templates

**Frontend:**
- [ ] Complete template management page
- [ ] Add template selector to plan form
- [ ] Add template preview component
- [ ] Test all notification flows

### Phase 5: Testing and Polish (Weeks 9-10)

**Testing:**
- [ ] Unit tests for all new models
- [ ] Unit tests for workflow services
- [ ] Integration tests for API endpoints
- [ ] End-to-end tests for remediation flow
- [ ] Load tests for SLA cron job
- [ ] Security tests for evidence access control

**Polish:**
- [ ] UI/UX improvements
- [ ] Error handling
- [ ] Performance optimization
- [ ] Documentation updates
- [ ] User acceptance testing

---

## 15. Technical Considerations

### 15.1 Performance

- **SLA Check Optimization:** Use indexed queries for `currentStatus` and `remediationDeadline`
- **File Upload:** Implement streaming upload to avoid memory issues
- **Notifications:** Use queue system for async sending
- **Caching:** Cache SLA configuration to reduce DB queries

### 15.2 Scalability

- **Multi-Tenant:** Ensure SLA check scales to 10,000+ tenants
- **File Storage:** S3 recommended for production, local acceptable for <100 tenants
- **Notification Queue:** Use Redis or Bull for reliable delivery
- **Database Indexes:** All query fields properly indexed

### 15.3 Error Handling

- **File Upload:** Graceful handling of upload failures with retry logic
- **SLA Check:** Continue processing if single risk fails
- **Notifications:** Log failures but don't block workflow
- **State Transitions:** Validate state before transition to prevent invalid states

### 15.4 Monitoring

- **SLA Check Duration:** Monitor cron job execution time
- **Notification Delivery:** Track send success/failure rates
- **Escalation Rate:** Monitor escalation frequency (too many = SLA too tight)
- **File Storage:** Monitor storage usage and costs

---

## 16. Migration Plan

### 16.1 Database Migrations

**Migration Script:** `backend/migrations/20260402_add_remediation_system.js`

```javascript
module.exports = async (db) => {
  // Update Risk model enum
  await Risk.updateMany(
    {},
    { $set: { currentStatus: 'Awaiting Vendor Response' } },
    { where: { currentStatus: { $in: ['In Remediation'] } }
  );

  // Add indexes
  await Risk.collection.createIndex({ remediationDeadline: 1 });
  await Risk.collection.createIndex({ remediationStartDate: 1 });

  console.log('Migration completed: Added remediation system');
};
```

### 16.2 Data Migration

- **No data migration needed** - remediation system is additive
- **Existing risks** continue to use old workflow until remediation plan is created
- **New risks** automatically use new workflow when approved by admin

### 16.3 Rollback Plan

- **Disable SLA cron job** if issues occur
- **Feature flag** to disable remediation system per tenant
- **Revert UI** to hide remediation tabs if feature disabled
- **No database rollback needed** - additive changes only

---

## 17. Acceptance Criteria

### 17.1 Functional Acceptance

- [ ] Users can create remediation plans using templates
- [ ] Remediation plans require dual approval (BO + RM)
- [ ] Approval override works with required reason
- [ ] Vendors can upload evidence during remediation
- [ ] Business Owners can validate evidence
- [ ] Both Vendor and BO can edit/delete evidence
- [ ] SLA reminders sent based on schedule
- [ ] Automatic escalation to Business Manager on timeout
- [ ] Admins can configure SLA per risk level
- [ ] Admins can disable escalation per level
- [ ] Notifications delivered via email and in-app
- [ ] All actions logged in audit trail

### 17.2 Non-Functional Acceptance

- [ ] System supports 10,000 concurrent remediation workflows
- [ ] SLA check completes within 5 minutes for 1,000 tenants
- [ ] File storage works with both local and S3
- [ ] Evidence files up to 100MB supported
- [ ] Notifications delivered within 5 minutes
- [ ] Complete audit trail maintained

### 17.3 Security Acceptance

- [ ] Evidence access control enforced by role
- [ ] File type validation prevents malicious uploads
- [ ] Tenant data isolation maintained
- [ ] All privileged actions logged
- [ ] Approval overrides require justification

---

## 18. Open Questions

**OQ-1:** Should we add a "Hold" state for remediation when vendor needs extension? (Not in current design)
**OQ-2:** Should Business Manager be able to modify risk details directly, or only intervene in remediation? (Current: intervention only)
**OQ-3:** Should we support re-opening risks after resolution? (Exists in existing model, clarify behavior for remediation)

---

## 19. Appendix: Workflow State Transition Matrix

| From State | To State | Trigger | Required By |
|------------|-----------|----------|-------------|
| Identified | Awaiting Remediation Plan | Admin approves risk | Admin |
| Awaiting Remediation Plan | Remediation Plan Review | Plan submitted | RM/Assessor/Admin |
| Remediation Plan Review | Remediation In Progress | BO + RM approve | BO, RM |
| Remediation Plan Review | Awaiting Remediation Plan | Rejected | BO, RM |
| Remediation Plan Review | Remediation In Progress | Override (with reason) | RM/Admin |
| Remediation In Progress | Escalated | Timeout + SLA enabled | System |
| Escalated | Remediation In Progress | BM approves | Business Manager |
| Escalated | Awaiting Remediation Plan | BM rejects plan | Business Manager |
| Remediation In Progress | Awaiting Validation | Vendor submits evidence | Vendor |
| Awaiting Validation | Pending Validation | Validated by Admin/RM | Admin/RM |
| Pending Validation | Resolved | BO + RM approve | BO, RM |
| Pending Validation | Awaiting Validation | Rejected (needs more evidence) | Admin, RM |
| Pending Validation | Resolved | Override (with reason) | RM/Admin |

---

## 20. Glossary

- **BO:** Business Owner
- **RM:** Risk Manager
- **BM:** Business Manager
- **SLA:** Service Level Agreement
- **TPRM:** Third-Party Risk Management
- **CRUD:** Create, Read, Update, Delete

---

**End of Design Specification**

---

## Change Log

| Date | Version | Changes | Author |
|-------|---------|---------|---------|
| 2026-04-02 | 1.0 | Initial design specification | OpenCode AI Assistant |
