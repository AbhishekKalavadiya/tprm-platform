# Vendor Reassessment Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable 3 ways to schedule/trigger vendor reassessments: (1) assessor sets date during review submission, (2) admin sets/modifies date during approval, (3) manual trigger from Active Vendors page. When the date arrives, a cron job auto-creates a new Inherent Risk assessment for the Business Owner.

**Architecture:** Reassessment dates are stored on the Vendor model (`next_reassessment_due` field, already exists). The assessor rating dialog and approval modal get a new date picker section. The Active Vendors page gets a functional Reassess button with a popup. A backend cron job runs daily to trigger reassessments for vendors whose due date has arrived. Reassessments create a new Inherent assessment (type `Periodic`) and transition the vendor back to `In Assessment` / `Inherent Assessment` status with a "Reassessment" tag.

**Tech Stack:** React/TypeScript (frontend), Node.js/Express/MongoDB (backend), node-cron (scheduler), existing shadcn/ui components.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `backend/src/modules/assessments/services/assessment.service.js` | Modify | Add `reassessment_date` handling in `assessorSubmit()` and `approveAssessment()` |
| `backend/src/modules/vendors/routes/vendor.routes.js` | Modify | Add `POST /:id/reassess` endpoint |
| `backend/src/modules/assessments/services/reassessment.service.js` | Create | Reassessment trigger logic (create new Inherent assessment, update vendor status) |
| `backend/src/modules/assessments/services/reassessmentCron.js` | Create | Daily cron job checking `next_reassessment_due` |
| `backend/server.js` | Modify | Register cron job on startup |
| `frontend/src/components/ReassessmentDateDialog.tsx` | Create | Reusable popup for selecting reassessment date (used by ActiveVendors) |
| `frontend/src/pages/AssessmentDetail.tsx` | Modify | Add reassessment date picker to assessor rating dialog |
| `frontend/src/components/AssessmentApprovalModal.tsx` | Modify | Add reassessment date section to approval modal |
| `frontend/src/pages/ActiveVendors.tsx` | Modify | Enable Reassess button, wire to popup |
| `frontend/src/pages/VendorDetail.tsx` | Modify | Add "Reassessment" badge, group assessments by year |
| `frontend/src/types/index.ts` | Modify | Add `reassessment_date` to Assessment type |

---

## Task 1: Backend - Reassessment Service

**Files:**
- Create: `backend/src/modules/assessments/services/reassessment.service.js`

- [ ] **Step 1: Create the reassessment service**

This service contains the core logic to trigger a reassessment for a vendor. It reuses the same pattern as the onboarding endpoint (`POST /:id/onboarding` in `vendor.routes.js:243-292`).

```javascript
/**
 * Reassessment Service
 * Creates a new Inherent Risk assessment for a vendor (periodic reassessment).
 */

const ensureInherentRiskTemplate = require('../../shared/utils/onboardingHelper');

class ReassessmentService {
    constructor(db) {
        this.db = db;
    }

    /**
     * Trigger a reassessment for a vendor.
     * @param {string} vendorId - The vendor to reassess
     * @param {string} userId - The user triggering this (or 'system' for cron)
     * @param {Object} options - { immediate: boolean }
     * @returns {Object} { vendor, assessment }
     */
    async triggerReassessment(vendorId, userId, options = {}) {
        const VendorModelFactory = require('../../vendors/models/Vendor');
        const Vendor = VendorModelFactory(this.db);
        const vendor = await Vendor.findById(vendorId)
            .populate('internalOwner businessOwnerId', 'name email');

        if (!vendor) throw new Error('Vendor not found');

        // Only allow reassessment from 'Approved - Active' status
        const currentStatus = vendor.vendor_status || vendor.status;
        if (currentStatus !== 'Approved - Active' && currentStatus !== 'Completed') {
            throw new Error(`Cannot reassess vendor in status: ${currentStatus}. Must be Approved - Active.`);
        }

        // 1. Find the Inherent Risk Questionnaire template
        const AssessmentService = require('./assessment.service');
        const assessmentService = new AssessmentService(this.db);
        const questionnaire = await assessmentService.ensureInherentRiskTemplate(userId);

        // 2. Count previous assessments for numbering
        const AssessmentModelFactory = require('../models/Assessment');
        const Assessment = AssessmentModelFactory(this.db);
        const previousCount = await Assessment.countDocuments({
            vendorId: vendor._id,
            assessmentType: 'Inherent'
        });

        // Find the latest completed inherent assessment for linking
        const latestCompleted = await Assessment.findOne({
            vendorId: vendor._id,
            assessmentType: 'Inherent',
            status: { $in: ['Approved', 'Completed', 'Closed'] }
        }).sort({ completedDate: -1 });

        // 3. Create the new Inherent Risk Assessment
        const assignedTo = vendor.businessOwnerId || vendor.internalOwner || userId;
        const assignedToId = typeof assignedTo === 'object' ? assignedTo._id : assignedTo;

        const assessment = await assessmentService.create({
            vendorId: vendor._id,
            questionnaireId: questionnaire._id,
            name: `Inherent Risk Reassessment #${previousCount} - ${vendor.name}`,
            status: 'Sent',
            assessmentType: 'Inherent',
            assessment_type: 'Periodic',
            assessment_number: previousCount + 1,
            previous_assessment_id: latestCompleted ? latestCompleted._id : null,
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            assignedTo: assignedToId,
            sentDate: new Date()
        }, userId);

        // 4. Transition vendor status back to Inherent Assessment
        vendor.status = 'Inherent Assessment';

        // Use state machine for vendor_status
        const VendorStateMachine = require('../../vendors/services/vendorStateMachine');
        const stateMachine = new VendorStateMachine(this.db);
        try {
            await stateMachine.transition(
                vendor._id,
                'In Assessment',
                { reason: 'Periodic Reassessment triggered' },
                userId
            );
        } catch (e) {
            console.warn('[ReassessmentService] State transition warning:', e.message);
            // Fallback: direct update
            vendor.vendor_status = 'In Assessment';
        }

        // 5. Update reassessment tracking fields
        vendor.last_reassessment_date = new Date();
        vendor.next_reassessment_due = null; // Clear until next approval sets it
        vendor.lastActivityDate = new Date();
        await vendor.save();

        // 6. Notify Business Owner
        const NotificationFactory = require('../../shared/models/Notification');
        const Notification = NotificationFactory(this.db);
        await Notification.create({
            recipient: assignedToId,
            title: 'Reassessment: Inherent Risk Assessment Assigned',
            message: `A periodic reassessment has been initiated for ${vendor.name}. Please complete the Inherent Risk Assessment.`,
            type: 'SYSTEM',
            resourceType: 'Assessment',
            resourceId: assessment._id
        });

        return { vendor, assessment };
    }
}

module.exports = ReassessmentService;
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/assessments/services/reassessment.service.js
git commit -m "feat: add ReassessmentService for triggering vendor reassessments"
```

---

## Task 2: Backend - Assessor Submit with Reassessment Date

**Files:**
- Modify: `backend/src/modules/assessments/services/assessment.service.js:313-379` (assessorSubmit method)
- Modify: `backend/src/modules/assessments/routes/assessment.routes.js:216-224` (assessor-submit route)

- [ ] **Step 1: Update `assessorSubmit()` to accept and save `reassessment_date`**

In `assessment.service.js`, at the end of the `assessorSubmit` method (before `await assessment.save()` at line 374), add vendor reassessment date handling:

```javascript
// Inside assessorSubmit(), after line 372 (calculateRiskScore) and before assessment.save():

        // Save reassessment date suggestion if provided
        if (ratingData.reassessment_date) {
            const Vendor = this.db.model('Vendor');
            const vendor = await Vendor.findById(assessment.vendorId);
            if (vendor) {
                vendor.next_reassessment_due = new Date(ratingData.reassessment_date);
                vendor.lastActivityDate = new Date();
                await vendor.save();
            }
        }
```

The route at `assessment.routes.js:216-224` already passes `req.body` to `assessorSubmit`, so no route change needed. The frontend will send `reassessment_date` as part of the body.

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/assessments/services/assessment.service.js
git commit -m "feat: assessor can set reassessment date during review submission"
```

---

## Task 3: Backend - Approval with Reassessment Date

**Files:**
- Modify: `backend/src/modules/assessments/services/assessment.service.js:440-600` (approveAssessment method)
- Modify: `backend/src/modules/assessments/routes/assessment.routes.js:244-253` (approve-decision route)

- [ ] **Step 1: Update `approveAssessment()` to accept and save `reassessment_date`**

Change the method signature to accept the reassessment date:

```javascript
// Change line 440 from:
async approveAssessment(id, decision, notes, userId) {
// To:
async approveAssessment(id, decision, notes, userId, reassessmentDate) {
```

After the vendor state transition block (after line 548), before the Risk Engine block, add:

```javascript
        // Set or update reassessment date from admin decision
        if (reassessmentDate && ['Approved', 'Approved with Conditions'].includes(decision)) {
            try {
                const Vendor = this.db.model('Vendor');
                const vendorDoc = await Vendor.findById(assessment.vendorId._id || assessment.vendorId);
                if (vendorDoc) {
                    vendorDoc.next_reassessment_due = new Date(reassessmentDate);
                    vendorDoc.lastActivityDate = new Date();
                    await vendorDoc.save();
                }
            } catch (err) {
                console.error('[AssessmentService] Failed to set reassessment date:', err.message);
            }
        }
```

- [ ] **Step 2: Update the route to pass `reassessment_date`**

In `assessment.routes.js`, change the approve-decision handler (line 244-253):

```javascript
router.put('/:id/approve-decision', RequirePermission('approve_risks'), async (req, res) => {
    try {
        const service = new AssessmentService(req.db);
        const { decision, notes, reassessment_date } = req.body;
        const result = await service.approveAssessment(req.params.id, decision, notes, req.user._id, reassessment_date);
        res.status(200).json({ success: true, message: `Assessment ${decision}`, data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/assessments/services/assessment.service.js backend/src/modules/assessments/routes/assessment.routes.js
git commit -m "feat: admin can set/modify reassessment date during approval"
```

---

## Task 4: Backend - Reassess Vendor Endpoint

**Files:**
- Modify: `backend/src/modules/vendors/routes/vendor.routes.js` (add new route after line 292)

- [ ] **Step 1: Add the POST /:id/reassess endpoint**

Add after the onboarding route (after line 292):

```javascript
/**
 * POST /api/vendors/:id/reassess
 * Manually trigger a reassessment for an active vendor.
 * Only Risk Managers and Admins can trigger this.
 */
router.post('/:id/reassess', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const ReassessmentService = require('../../assessments/services/reassessment.service');
        const reassessmentService = new ReassessmentService(req.db);

        const { reassessment_date, immediate } = req.body;

        if (immediate) {
            // Trigger reassessment immediately
            const result = await reassessmentService.triggerReassessment(
                req.params.id,
                req.user._id,
                { immediate: true }
            );
            return res.status(200).json({
                success: true,
                message: 'Reassessment triggered immediately',
                data: result
            });
        }

        if (!reassessment_date) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a reassessment_date or set immediate: true'
            });
        }

        // Schedule for a future date (just set the date, cron will trigger it)
        const VendorService = require('../services/vendor.service');
        const service = new VendorService(req.db);
        const vendor = await service.getById(req.params.id);

        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

        vendor.next_reassessment_due = new Date(reassessment_date);
        vendor.lastActivityDate = new Date();
        await vendor.save();

        res.status(200).json({
            success: true,
            message: `Reassessment scheduled for ${new Date(reassessment_date).toLocaleDateString()}`,
            data: { vendor }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/modules/vendors/routes/vendor.routes.js
git commit -m "feat: add POST /vendors/:id/reassess endpoint for manual reassessment"
```

---

## Task 5: Backend - Reassessment Cron Job

**Files:**
- Create: `backend/src/modules/assessments/services/reassessmentCron.js`
- Modify: `backend/server.js` (register cron)

- [ ] **Step 1: Create the cron job service**

```javascript
/**
 * Reassessment Cron Job
 * Runs daily at 2:00 AM to check for vendors needing reassessment.
 */

const cron = require('node-cron');
const { getMasterConnection } = require('../../shared/config/masterDb');
const { getTenantConnection } = require('../../shared/config/dbManager');

const startReassessmentCron = () => {
    // Run daily at 2:00 AM
    cron.schedule('0 2 * * *', async () => {
        console.log('[ReassessmentCron] Running daily reassessment check...');

        try {
            const masterConn = await getMasterConnection();
            const MasterTenantSchema = require('../../admin/models/MasterTenant');
            const MasterTenant = masterConn.models.MasterTenant || masterConn.model('MasterTenant', MasterTenantSchema);

            const tenants = await MasterTenant.find({ isActive: true });

            for (const tenant of tenants) {
                try {
                    const tenantDb = await getTenantConnection(tenant.databaseName);
                    await processTenantsReassessments(tenantDb, tenant._id.toString());
                } catch (err) {
                    console.error(`[ReassessmentCron] Error processing tenant ${tenant.name}:`, err.message);
                }
            }

            console.log('[ReassessmentCron] Daily check completed.');
        } catch (err) {
            console.error('[ReassessmentCron] Fatal error:', err.message);
        }
    });

    console.log('[ReassessmentCron] Scheduled daily at 2:00 AM');
};

async function processTenantsReassessments(tenantDb, tenantId) {
    const VendorModelFactory = require('../../vendors/models/Vendor');
    const Vendor = VendorModelFactory(tenantDb);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find vendors with due reassessments that are currently active
    const dueVendors = await Vendor.find({
        next_reassessment_due: { $lte: today },
        vendor_status: 'Approved - Active',
        isActive: true
    });

    if (dueVendors.length === 0) return;

    console.log(`[ReassessmentCron] Found ${dueVendors.length} vendors due for reassessment in tenant ${tenantDb.name}`);

    const ReassessmentService = require('./reassessment.service');
    const reassessmentService = new ReassessmentService(tenantDb);

    for (const vendor of dueVendors) {
        try {
            // Use a system user ID or the vendor's internal owner
            const triggeredBy = vendor.internalOwner || vendor.businessOwnerId;
            if (!triggeredBy) {
                console.warn(`[ReassessmentCron] Vendor ${vendor.name} has no owner assigned, skipping.`);
                continue;
            }

            await reassessmentService.triggerReassessment(
                vendor._id,
                triggeredBy,
                { immediate: true }
            );

            console.log(`[ReassessmentCron] Triggered reassessment for vendor: ${vendor.name}`);
        } catch (err) {
            console.error(`[ReassessmentCron] Failed to trigger reassessment for ${vendor.name}:`, err.message);
        }
    }
}

module.exports = startReassessmentCron;
```

- [ ] **Step 2: Register the cron in server.js**

Find the section in `server.js` where the server starts listening (look for `app.listen` or the HTTP server start). Add near the other scheduled tasks:

```javascript
// After server starts listening, add:
const startReassessmentCron = require('./src/modules/assessments/services/reassessmentCron');
startReassessmentCron();
```

- [ ] **Step 3: Ensure node-cron is installed**

Run: `cd backend && npm ls node-cron`

If not installed: `npm install node-cron`

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/assessments/services/reassessmentCron.js backend/server.js
git commit -m "feat: add daily cron job for automatic vendor reassessment triggering"
```

---

## Task 6: Frontend - Assessor Rating Dialog with Reassessment Date

**Files:**
- Modify: `frontend/src/pages/AssessmentDetail.tsx:799-862` (rating modal)

- [ ] **Step 1: Add reassessment date state and UI to the rating dialog**

Add a new state variable near the other state declarations (around line 60-80 area, near `finalRating` and `finalNotes`):

```typescript
const [reassessmentDate, setReassessmentDate] = useState('');
```

Replace the rating dialog (lines 799-862) with this enhanced version that includes a reassessment date section showing flag summary and a date picker:

```tsx
{/* Assessor Rating Submission Dialog */}
<Dialog open={showRatingModal} onOpenChange={setShowRatingModal}>
    <DialogContent className="max-w-xl">
        <DialogHeader>
            <DialogTitle>Submit Assessment Rating</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
            <div className="grid gap-2">
                <Label htmlFor="rating">Final Risk Rating *</Label>
                <Select value={finalRating} onValueChange={setFinalRating}>
                    <SelectTrigger id="rating">
                        <SelectValue placeholder="Select rating" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Low">Low Risk</SelectItem>
                        <SelectItem value="Medium">Medium Risk</SelectItem>
                        <SelectItem value="High">High Risk</SelectItem>
                        <SelectItem value="Critical">Critical Risk</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="notes">Assessment Notes</Label>
                <Textarea
                    id="notes"
                    rows={3}
                    placeholder="Add your overall assessment notes..."
                    value={finalNotes}
                    onChange={(e) => setFinalNotes(e.target.value)}
                />
            </div>

            {/* Flags Summary */}
            {(() => {
                const flaggedResponses = Object.entries(responseFlags || {}).filter(([_, v]) => v);
                if (flaggedResponses.length === 0) return null;
                const counts: Record<string, number> = {};
                flaggedResponses.forEach(([_, severity]) => {
                    const s = severity as string;
                    counts[s] = (counts[s] || 0) + 1;
                });
                return (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-xs font-semibold text-amber-800 mb-2">Flagged Findings</p>
                        <div className="flex gap-3">
                            {counts['Critical'] && <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200">Critical: {counts['Critical']}</Badge>}
                            {counts['High'] && <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200">High: {counts['High']}</Badge>}
                            {counts['Medium'] && <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-200">Medium: {counts['Medium']}</Badge>}
                            {counts['Low'] && <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">Low: {counts['Low']}</Badge>}
                        </div>
                    </div>
                );
            })()}

            {/* Reassessment Date */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <Label htmlFor="reassessment-date" className="text-xs font-semibold text-blue-800">
                    Suggest Reassessment Date (Optional)
                </Label>
                <p className="text-[11px] text-blue-600 mb-2">
                    The Admin/Risk Manager can review and modify this during approval.
                </p>
                <Input
                    id="reassessment-date"
                    type="date"
                    value={reassessmentDate}
                    onChange={(e) => setReassessmentDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="bg-white"
                />
            </div>
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => setShowRatingModal(false)}>
                Cancel
            </Button>
            <Button
                onClick={async () => {
                    try {
                        setSaving(true);
                        await api.put(`/assessments/${id}/assessor-submit`, {
                            rating: finalRating,
                            notes: finalNotes,
                            decisionNotes: finalNotes,
                            responseFlags,
                            responseComments,
                            reassessment_date: reassessmentDate || null
                        });
                        showToast('Assessment risk rating submitted successfully', 'success');
                        setShowRatingModal(false);
                        setReassessmentDate('');
                        const res = await api.get(`/assessments/${id}`);
                        setAssessment(res.data.data.assessment || res.data.data);
                    } catch (err) {
                        showToast('Failed to submit rating', 'error');
                    } finally {
                        setSaving(false);
                    }
                }}
                disabled={saving}
            >
                Submit Rating
            </Button>
        </DialogFooter>
    </DialogContent>
</Dialog>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/AssessmentDetail.tsx
git commit -m "feat: add reassessment date picker and flag summary to assessor rating dialog"
```

---

## Task 7: Frontend - Approval Modal with Reassessment Date

**Files:**
- Modify: `frontend/src/components/AssessmentApprovalModal.tsx`

- [ ] **Step 1: Add reassessment date state and fetch existing date**

Add state and fetch the vendor's existing `next_reassessment_due` when modal opens. Near line 47 (after `action` state), add:

```typescript
const [reassessmentDate, setReassessmentDate] = useState('');
```

In the `useEffect` on line 50-58, after `fetchRiskStats()`, add a fetch for the vendor's reassessment date:

```typescript
useEffect(() => {
    if (isOpen && assessment?._id) {
        fetchRiskStats();
        // Fetch existing reassessment date from vendor
        const vendorId = typeof assessment.vendorId === 'object'
            ? (assessment.vendorId as any)._id
            : assessment.vendorId;
        if (vendorId) {
            api.get(`/vendors/${vendorId}`).then(res => {
                const v = res.data?.data?.vendor;
                if (v?.next_reassessment_due) {
                    setReassessmentDate(new Date(v.next_reassessment_due).toISOString().split('T')[0]);
                }
            }).catch(() => {});
        }
    } else {
        setNotes('');
        setAction(null);
        setRiskStats(null);
        setReassessmentDate('');
    }
}, [isOpen, assessment]);
```

- [ ] **Step 2: Update `handleSubmit` to include reassessment date**

Change the `handleSubmit` function (line 76-108). Replace the `await onDecision(decision, notes)` call (line 100) with:

```typescript
// @ts-ignore
await onDecision(decision, notes, reassessmentDate || null);
```

- [ ] **Step 3: Update the props interface to accept reassessment date**

Change the interface (line 29-34):

```typescript
interface AssessmentApprovalModalProps {
    isOpen: boolean;
    onClose: () => void;
    assessment: Assessment;
    onDecision: (decision: 'Approved' | 'Approved with Conditions' | 'Rejected', notes: string, reassessmentDate?: string | null) => Promise<void>;
}
```

- [ ] **Step 4: Add reassessment date UI section**

After the `Separator` (line 237) and before the Decision Actions section (line 239), add a new section:

```tsx
{/* Reassessment Scheduling */}
<div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
    <TypographyH4 className="mb-2 text-base flex items-center gap-2 text-blue-900">
        <RefreshCw className="h-4 w-4" /> Reassessment Schedule
    </TypographyH4>
    <TypographyMuted className="text-xs mb-3">
        Set a future date for vendor reassessment. If the assessor already suggested a date, it is pre-filled below.
    </TypographyMuted>
    <div className="flex items-center gap-3">
        <input
            type="date"
            value={reassessmentDate}
            onChange={(e) => setReassessmentDate(e.target.value)}
            min={new Date().toISOString().split('T')[0]}
            className="flex h-9 w-full max-w-[220px] rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        {reassessmentDate && (
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setReassessmentDate('')}
                className="text-xs text-muted-foreground"
            >
                Clear
            </Button>
        )}
    </div>
</div>

<Separator />
```

Also add `RefreshCw` to the lucide-react import on line 16:

```typescript
import { AlertCircle, CheckCircle, XCircle, AlertTriangle, Shield, FileText, Activity, RefreshCw } from 'lucide-react';
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/AssessmentApprovalModal.tsx
git commit -m "feat: add reassessment date section to approval modal"
```

---

## Task 8: Frontend - Wire Approval Modal Reassessment Date to Backend

**Files:**
- Modify: `frontend/src/pages/AssessmentDetail.tsx:325-341` (handleFinalDecision)

- [ ] **Step 1: Update `handleFinalDecision` to pass reassessment_date**

Replace the `handleFinalDecision` function (lines 325-341):

```typescript
const handleFinalDecision = async (decision: 'Approved' | 'Approved with Conditions' | 'Rejected', notes: string, reassessmentDate?: string | null) => {
    try {
        setSaving(true);
        await api.put(`/assessments/${id}/approve-decision`, {
            decision,
            notes,
            reassessment_date: reassessmentDate || null
        });
        showToast(`Assessment marked as ${decision}`, 'success');

        // Refresh data
        const res = await api.get(`/assessments/${id}`);
        setAssessment(res.data.data.assessment || res.data.data);
        window.scrollTo(0, 0);
    } catch (err: any) {
        console.error(err);
        showToast(err.response?.data?.message || 'Failed to record decision', 'error');
    } finally {
        setSaving(false);
    }
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/AssessmentDetail.tsx
git commit -m "feat: pass reassessment date from approval modal to backend"
```

---

## Task 9: Frontend - Reassessment Date Dialog Component

**Files:**
- Create: `frontend/src/components/ReassessmentDateDialog.tsx`

- [ ] **Step 1: Create the reusable reassessment date dialog**

This dialog is used by the Active Vendors page when "Reassess" is clicked.

```tsx
import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { RefreshCw, Calendar, Zap } from 'lucide-react';
import { cn } from '../lib/utils';

interface ReassessmentDateDialogProps {
    isOpen: boolean;
    onClose: () => void;
    vendorName: string;
    currentReassessmentDate?: string | null;
    onConfirm: (date: string | null, immediate: boolean) => Promise<void>;
}

export const ReassessmentDateDialog: React.FC<ReassessmentDateDialogProps> = ({
    isOpen,
    onClose,
    vendorName,
    currentReassessmentDate,
    onConfirm
}) => {
    const [date, setDate] = useState(
        currentReassessmentDate
            ? new Date(currentReassessmentDate).toISOString().split('T')[0]
            : ''
    );
    const [submitting, setSubmitting] = useState(false);

    const handleSchedule = async () => {
        if (!date) return;
        try {
            setSubmitting(true);
            await onConfirm(date, false);
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    const handleImmediate = async () => {
        try {
            setSubmitting(true);
            await onConfirm(null, true);
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <RefreshCw className="h-5 w-5 text-blue-600" />
                        Reassess Vendor
                    </DialogTitle>
                    <DialogDescription>
                        Schedule or immediately start a reassessment for <strong>{vendorName}</strong>.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    {/* Schedule for future date */}
                    <div className="p-4 border rounded-lg bg-slate-50">
                        <Label className="text-sm font-semibold flex items-center gap-2 mb-2">
                            <Calendar className="h-4 w-4 text-slate-600" />
                            Schedule Reassessment
                        </Label>
                        <p className="text-xs text-muted-foreground mb-3">
                            A new Inherent Risk Assessment will be auto-triggered on this date.
                        </p>
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                            className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                        <Button
                            className="w-full mt-3"
                            onClick={handleSchedule}
                            disabled={!date || submitting}
                        >
                            {submitting ? 'Scheduling...' : 'Schedule Reassessment'}
                        </Button>
                    </div>

                    <div className="flex items-center gap-3">
                        <Separator className="flex-1" />
                        <span className="text-xs text-muted-foreground font-medium">OR</span>
                        <Separator className="flex-1" />
                    </div>

                    {/* Start immediately */}
                    <Button
                        variant="outline"
                        className="w-full h-auto py-3 flex items-center gap-3 border-blue-200 hover:bg-blue-50 hover:border-blue-300"
                        onClick={handleImmediate}
                        disabled={submitting}
                    >
                        <Zap className="h-4 w-4 text-blue-600" />
                        <div className="text-left">
                            <p className="text-sm font-medium">Start Reassessment Now</p>
                            <p className="text-[11px] text-muted-foreground">
                                Immediately create a new Inherent Risk Assessment
                            </p>
                        </div>
                    </Button>
                </div>

                <DialogFooter>
                    <Button variant="ghost" onClick={onClose} disabled={submitting}>
                        Cancel
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/ReassessmentDateDialog.tsx
git commit -m "feat: create ReassessmentDateDialog component for Active Vendors page"
```

---

## Task 10: Frontend - Active Vendors Page Reassess Button

**Files:**
- Modify: `frontend/src/pages/ActiveVendors.tsx:262-270` (reassess button)

- [ ] **Step 1: Add imports, state, and handler**

At the top of the file (after existing imports around line 28), add:

```typescript
import { ReassessmentDateDialog } from '../components/ReassessmentDateDialog';
```

Inside the `ActiveVendors` component (after the filter states around line 43), add:

```typescript
const [reassessVendor, setReassessVendor] = useState<Vendor | null>(null);
```

Add a handler function (after `fetchActiveVendors`):

```typescript
const handleReassess = async (date: string | null, immediate: boolean) => {
    if (!reassessVendor) return;
    try {
        await api.post(`/vendors/${reassessVendor._id}/reassess`, {
            reassessment_date: date,
            immediate
        });
        showToast(
            immediate
                ? `Reassessment started for ${reassessVendor.name}`
                : `Reassessment scheduled for ${reassessVendor.name}`,
            'success'
        );
        fetchActiveVendors(); // Refresh list
    } catch (err: any) {
        showToast(err.response?.data?.message || 'Failed to trigger reassessment', 'error');
    }
};
```

- [ ] **Step 2: Enable the Reassess button**

Replace lines 262-270 (the disabled Reassess button):

```tsx
{(user?.role === 'Administrator' || user?.role === 'Risk Manager') && (
    <Button
        variant="outline"
        size="sm"
        className="gap-1 hidden group-hover:flex text-blue-600 border-blue-200 hover:bg-blue-50"
        onClick={(e) => {
            e.stopPropagation();
            setReassessVendor(vendor);
        }}
    >
        <RefreshCw className="h-3 w-3" /> Reassess
    </Button>
)}
```

- [ ] **Step 3: Add the dialog at the bottom of the component (before closing tags)**

Before the final `</div>` of the component (around line 287), add:

```tsx
{/* Reassessment Dialog */}
<ReassessmentDateDialog
    isOpen={!!reassessVendor}
    onClose={() => setReassessVendor(null)}
    vendorName={reassessVendor?.name || ''}
    currentReassessmentDate={(reassessVendor as any)?.next_reassessment_due}
    onConfirm={handleReassess}
/>
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ActiveVendors.tsx
git commit -m "feat: enable Reassess button on Active Vendors page with date dialog"
```

---

## Task 11: Frontend - Reassessment Badge on Vendor Detail

**Files:**
- Modify: `frontend/src/pages/VendorDetail.tsx`

- [ ] **Step 1: Add Reassessment badge in the vendor header**

Find the vendor header area (around line 383-387 where vendor name, status badge, and risk badge are shown). After the RiskBadge, add:

```tsx
{assessments.some(a => a.assessment_type === 'Periodic') && (
    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
        <RefreshCw className="h-3 w-3 mr-1" />
        Reassessment
    </Badge>
)}
```

Add `RefreshCw` to the lucide-react import if not already present (check the import block at lines 13-39).

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/VendorDetail.tsx
git commit -m "feat: show Reassessment badge on vendor detail when periodic assessments exist"
```

---

## Task 12: Frontend - Assessment History Grouped by Year

**Files:**
- Modify: `frontend/src/pages/VendorDetail.tsx` (Assessments tab)

- [ ] **Step 1: Find the Assessments tab content and add year grouping**

Read the Assessments tab content in VendorDetail.tsx. Find the `TabsContent value="assessments"` section. The assessments are currently rendered as a flat list/table. Wrap them in year-based groups.

Find the assessments tab section and replace the flat list with grouped rendering. Add this grouping logic before the JSX render of the assessments tab:

In the component body (near other helper functions), add:

```typescript
// Group assessments by year (using start date or createdAt)
const groupedAssessments = React.useMemo(() => {
    const groups: Record<string, Assessment[]> = {};
    const sorted = [...assessments].sort((a, b) =>
        new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime()
    );
    for (const a of sorted) {
        const date = a.createdAt || a.sentDate || '';
        const year = date ? new Date(date).getFullYear().toString() : 'Unknown';
        if (!groups[year]) groups[year] = [];
        groups[year].push(a);
    }
    return groups;
}, [assessments]);
```

Then in the Assessments TabsContent, wrap the existing assessment list/table inside year sections. Each year section should have a collapsible header showing:

```tsx
{Object.entries(groupedAssessments).map(([year, yearAssessments]) => {
    const startDate = yearAssessments[yearAssessments.length - 1]?.createdAt;
    const endDate = yearAssessments[0]?.completedDate || yearAssessments[0]?.createdAt;
    return (
        <div key={year} className="mb-4">
            <div className="flex items-center gap-2 mb-2 px-1">
                <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-xs font-semibold">
                    {year}
                </Badge>
                <span className="text-xs text-muted-foreground">
                    {startDate && new Date(startDate).toLocaleDateString()} — {endDate && new Date(endDate).toLocaleDateString()}
                </span>
                <span className="text-xs text-muted-foreground">
                    ({yearAssessments.length} assessment{yearAssessments.length !== 1 ? 's' : ''})
                </span>
            </div>
            {/* Render the existing assessment rows/cards for yearAssessments here */}
            {/* Replace the original assessment iteration with yearAssessments */}
        </div>
    );
})}
```

The exact integration depends on the current assessment rendering code in the Assessments tab. The implementor should find the `assessments.map(...)` or `assessments.filter(...).map(...)` call in the Assessments TabsContent and wrap it with the year grouping above.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/VendorDetail.tsx
git commit -m "feat: group assessment history by year with date range headers"
```

---

## Task 13: Frontend Types Update

**Files:**
- Modify: `frontend/src/types/index.ts`

- [ ] **Step 1: Add reassessment_date to Assessment type if not present**

The Assessment interface (line 90+) already has `assessment_type` and `assessment_number`. No additional fields needed on Assessment.

Verify the Vendor interface has reassessment fields (it should from the exploration - lines 61-64):

```typescript
reassessment_frequency?: number;
last_reassessment_date?: string;
next_reassessment_due?: string;
```

If these are missing, add them to the Vendor interface.

- [ ] **Step 2: Commit (if changes made)**

```bash
git add frontend/src/types/index.ts
git commit -m "chore: verify reassessment types in frontend interfaces"
```

---

## Task 14: Integration Test

- [ ] **Step 1: Manual test - Way 1 (Assessor sets date)**

1. Log in as Assessor
2. Open an assessment in "Under Review" status
3. Click "Submit Rating"
4. Verify the dialog shows flagged findings summary and a reassessment date picker
5. Set a date and submit
6. Verify the vendor's `next_reassessment_due` is updated in the database

- [ ] **Step 2: Manual test - Way 2 (Admin approval)**

1. Log in as Admin/Risk Manager
2. Open an assessment in "Pending Approval" status
3. Click "Review & Approve"
4. Verify the reassessment date section shows the assessor's suggested date (if any)
5. Modify the date and approve
6. Verify vendor `next_reassessment_due` is updated

- [ ] **Step 3: Manual test - Way 3 (Active Vendors page)**

1. Log in as Admin/Risk Manager
2. Go to Active Vendors page
3. Hover over a vendor row
4. Click "Reassess" button
5. Test "Schedule Reassessment" with a future date
6. Test "Start Reassessment Now" - verify new Inherent assessment is created and vendor status changes to "In Assessment"

- [ ] **Step 4: Verify reassessment badge**

1. Navigate to the vendor detail page for a vendor with a Periodic assessment
2. Verify the "Reassessment" badge appears in the header
3. Verify assessments are grouped by year in the Assessments tab

- [ ] **Step 5: Commit all remaining changes**

```bash
git add -A
git commit -m "feat: complete vendor reassessment workflow - 3 trigger methods, cron job, and UI updates"
```
