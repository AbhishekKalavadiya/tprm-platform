/**
 * =============================================================================
 * Remediation Workflow Routes
 * =============================================================================
 * Mounted at /api/risks/:riskId (nested inside risk routes as merge param).
 * Parent router already applies TenantResolver + AuthGuard, so req.db and req.user
 * are available here.
 */
const express = require('express');
const router = express.Router({ mergeParams: true });
const { RequirePermission } = require('../../../security/middleware/AuthGuard');
const RemediationService = require('../services/remediation.service');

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

// Lazily require the notification service so a missing file during development
// doesn't break route loading. Phase 4 creates it.
const getNotifSvc = (db) => {
    try {
        const NotifSvc = require('../services/remediationNotification.service');
        return new NotifSvc(db);
    } catch (err) {
        return null;
    }
};

// POST /api/risks/:riskId/remediation-plan
router.post('/remediation-plan',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.submitPlan(req.params.riskId, req.user, req.body);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) await notifSvc.notifyPlanApprovalRequired(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/approve
router.post('/remediation-plan/approve',
    RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.approvePlan(req.params.riskId, req.user, req.body.comments);

        if (risk.currentStatus === 'Remediation In Progress') {
            const notifSvc = getNotifSvc(db);
            if (notifSvc) await notifSvc.notifyPlanApproved(risk);
        }
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/approve-override
router.post('/remediation-plan/approve-override',
    RequirePermission('risks_override_approve'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.overridePlanApproval(req.params.riskId, req.user, req.body.reason);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) {
            await notifSvc.notifyOverrideUsed(risk, req.user, 'plan', req.body.reason);
            await notifSvc.notifyPlanApproved(risk);
        }

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation-plan/reject
router.post('/remediation-plan/reject',
    RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.rejectPlan(req.params.riskId, req.user, req.body.reason);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) await notifSvc.notifyPlanRejected(risk, req.body.reason);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/ready-for-validation
router.post('/remediation/ready-for-validation',
    RequirePermission('risks_respond'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.markReadyForValidation(req.params.riskId, req.user);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) await notifSvc.notifyValidationRequested(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/validate
router.post('/remediation/validate',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.validateEvidence(req.params.riskId, req.user, req.body.notes);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) await notifSvc.notifyFinalApprovalRequired(risk);

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/validate/reject
router.post('/remediation/validate/reject',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.rejectValidation(req.params.riskId, req.user, req.body.reason);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/final-approve
router.post('/remediation/final-approve',
    RequirePermission('risks_approve'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.finalApprove(req.params.riskId, req.user, req.body.comments);

        if (risk.currentStatus === 'Resolved') {
            const notifSvc = getNotifSvc(db);
            if (notifSvc) await notifSvc.notifyRiskResolved(risk);
        }
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/remediation/final-approve-override
router.post('/remediation/final-approve-override',
    RequirePermission('risks_override_approve'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.overrideFinalApproval(req.params.riskId, req.user, req.body.reason);

        const notifSvc = getNotifSvc(db);
        if (notifSvc) {
            await notifSvc.notifyOverrideUsed(risk, req.user, 'final', req.body.reason);
            await notifSvc.notifyRiskResolved(risk);
        }

        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/escalation/approve
router.post('/escalation/approve',
    RequirePermission('risks_escalate_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.escalationApprove(req.params.riskId, req.user, req.body.extendDays || 0);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/escalation/reject
router.post('/escalation/reject',
    RequirePermission('risks_escalate_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.escalationReject(req.params.riskId, req.user, req.body.reason);
        res.json({ success: true, data: risk });
    })
);

// POST /api/risks/:riskId/assign-business-manager
router.post('/assign-business-manager',
    RequirePermission('risks_manage'),
    wrap(async (req, res) => {
        const db = req.db;
        const svc = new RemediationService(db);
        const risk = await svc.assignBusinessManager(req.params.riskId, req.user, req.body.businessManagerId);
        res.json({ success: true, data: risk });
    })
);

module.exports = router;
