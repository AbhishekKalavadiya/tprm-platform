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

        const { templateId, steps, businessManagerId } = planData;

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
