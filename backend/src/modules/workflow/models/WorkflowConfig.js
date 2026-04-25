/**
 * =============================================================================
 * WorkflowConfig Model (Workflow Module)
 * =============================================================================
 *
 * Per-tenant vendor workflow configuration.
 * Stores stage order and per-stage settings (toggles, dropdowns, etc.)
 */

const mongoose = require('mongoose');

const StageSettingsSchema = new mongoose.Schema({
    // --- Onboarding ---
    sendWelcomeEmail: { type: Boolean, default: false },
    autoTriggerInherent: { type: Boolean, default: false },

    // --- Inherent Assessment / Vendor In-Progress ---
    questionnaireTemplate: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire', default: null },
    sendEmailOnSent: { type: Boolean, default: true },
    sendReminderAfterDays: { type: Number, default: 0 }, // 0 = disabled

    // --- Under Review ---
    notifyReviewerOnSubmit: { type: Boolean, default: true },
    requireRejectionComments: { type: Boolean, default: false },

    // --- Risk Management ---
    notifyVendorOnRisk: { type: Boolean, default: true },
    autoMoveToLiveOnResolved: { type: Boolean, default: false },

    // --- Reassessment ---
    notifyOwnerBeforeReassessment: { type: Boolean, default: true },

    // --- Live ---
    reassessmentFrequencyMonths: { type: Number, default: 12 },
}, { _id: false });

const WorkflowStageSchema = new mongoose.Schema({
    key: { type: String, required: true },
    label: { type: String, required: true },
    position: { type: Number, required: true },
    enabled: { type: Boolean, default: true },
    settings: { type: StageSettingsSchema, default: () => ({}) },
}, { _id: false });

const WorkflowConfigSchema = new mongoose.Schema({
    stages: { type: [WorkflowStageSchema], required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = function (db) {
    if (db.models.WorkflowConfig) return db.models.WorkflowConfig;
    return db.model('WorkflowConfig', WorkflowConfigSchema);
};

// Default stages for new tenants
module.exports.DEFAULT_STAGES = [
    { key: 'onboarding', label: 'Onboarding', position: 0, enabled: true, settings: { sendWelcomeEmail: false, autoTriggerInherent: false } },
    { key: 'inherent_assessment', label: 'Inherent Assessment', position: 1, enabled: true, settings: { questionnaireTemplate: null, sendEmailOnSent: true, sendReminderAfterDays: 0 } },
    { key: 'vendor_in_progress', label: 'Vendor In-Progress', position: 2, enabled: true, settings: { questionnaireTemplate: null, sendEmailOnSent: true, sendReminderAfterDays: 0 } },
    { key: 'under_review', label: 'Under Review', position: 3, enabled: true, settings: { notifyReviewerOnSubmit: true, requireRejectionComments: false } },
    { key: 'risk_management', label: 'Risk Management', position: 4, enabled: true, settings: { notifyVendorOnRisk: true, autoMoveToLiveOnResolved: false } },
    { key: 'reassessment', label: 'Reassessment', position: 5, enabled: true, settings: { notifyOwnerBeforeReassessment: true } },
    { key: 'live', label: 'Live', position: 6, enabled: true, settings: { reassessmentFrequencyMonths: 12 } },
];
