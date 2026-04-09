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
            if (typeof emailService.sendEmail === 'function') {
                await emailService.sendEmail({ to, subject, html });
            } else {
                console.warn('[notif] emailService has no sendEmail export');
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
        if (!p) return true;
        return p.email?.enabled !== false && p.email?.[category] !== false;
    }

    // -------------------------------------------------------------------
    // Dispatch methods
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
