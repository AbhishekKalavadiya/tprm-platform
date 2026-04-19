/**
 * =============================================================================
 * Automation Routes (Workflow Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

// Services
const automationService = require('../services/automationService');
const vendorOffboardingService = require('../services/vendorOffboardingService');
const lifecycleAutomationScheduler = require('../services/lifecycleAutomationScheduler');

router.use(TenantResolver);
router.use(AuthGuard);

// Vendor Offboarding
router.post('/offboard-vendor/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const result = await vendorOffboardingService.offboardVendor(
            req.params.id,
            req.body,
            req.db, // Pass the actual database connection
            req.user._id,
            req.user.email
        );
        res.json({ success: true, message: 'Vendor offboarded', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/offboarding-candidates', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const candidates = await vendorOffboardingService.getOffboardingCandidates(req.db, parseInt(req.query.daysInactive) || 365);
        res.json({ success: true, count: candidates.length, data: { candidates } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Approve offboarding (after questionnaire is completed)
router.post('/approve-offboard/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const result = await vendorOffboardingService.approveOffboarding(
            req.params.id,
            req.db, // Pass the actual database connection
            req.user._id,
            req.user.email
        );
        res.json({ success: true, message: 'Offboarding approved', data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Lifecycle Triggers
router.post('/trigger-auto-reassessment', RequirePermission('assessments_manage'), async (req, res) => {
    try {
        await lifecycleAutomationScheduler.triggerAutoReassessment(req.dbName);

        // Also run the dedicated reassessmentCron for this tenant to catch
        // vendors using the next_reassessment_due date path
        const { getTenantConnection } = require('../../../../config/dbManager');
        const tenantDb = await getTenantConnection(req.dbName);
        const VendorFactory = require('../../vendors/models/Vendor');
        const Vendor = VendorFactory(tenantDb);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const dueVendors = await Vendor.find({
            next_reassessment_due: { $lte: today },
            vendor_status: 'Approved - Active',
            isActive: true
        });

        res.json({
            success: true,
            message: `Auto-reassessment triggered. Found ${dueVendors.length} vendor(s) with overdue reassessment dates.`
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/trigger-auto-archive', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        await lifecycleAutomationScheduler.triggerAutoArchive(req.dbName);
        res.json({ success: true, message: 'Auto-archive triggered' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Automation Rules CRUD
router.get('/rules', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const AutomationRuleSchema = require('../models/AutomationRule').schema;
        const AutomationRule = req.db.models.AutomationRule || req.db.model('AutomationRule', AutomationRuleSchema);
        const rules = await AutomationRule.find().populate('createdBy', 'name email').sort({ createdAt: -1 });
        res.json({ success: true, count: rules.length, data: { rules } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/rules', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const AutomationRuleSchema = require('../models/AutomationRule').schema;
        const AutomationRule = req.db.models.AutomationRule || req.db.model('AutomationRule', AutomationRuleSchema);
        const rule = await AutomationRule.create({ ...req.body, createdBy: req.user._id });
        res.status(201).json({ success: true, message: 'Rule created', data: rule });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.put('/rules/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const AutomationRuleSchema = require('../models/AutomationRule').schema;
        const AutomationRule = req.db.models.AutomationRule || req.db.model('AutomationRule', AutomationRuleSchema);
        const rule = await AutomationRule.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!rule) return res.status(404).json({ success: false, message: 'Rule not found' });
        res.json({ success: true, message: 'Rule updated', data: rule });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.delete('/rules/:id', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const AutomationRuleSchema = require('../models/AutomationRule').schema;
        const AutomationRule = req.db.models.AutomationRule || req.db.model('AutomationRule', AutomationRuleSchema);
        const rule = await AutomationRule.findByIdAndDelete(req.params.id);
        if (!rule) return res.status(404).json({ success: false, message: 'Rule not found' });
        res.json({ success: true, message: 'Rule deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/rules/:id/toggle', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const AutomationRuleSchema = require('../models/AutomationRule').schema;
        const AutomationRule = req.db.models.AutomationRule || req.db.model('AutomationRule', AutomationRuleSchema);
        const rule = await AutomationRule.findById(req.params.id);
        if (!rule) return res.status(404).json({ success: false, message: 'Rule not found' });
        rule.isActive = !rule.isActive;
        await rule.save();
        res.json({ success: true, message: `Rule ${rule.isActive ? 'activated' : 'deactivated'}`, data: rule });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
