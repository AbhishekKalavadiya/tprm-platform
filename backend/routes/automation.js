/**
 * Automation Routes
 * API endpoints for workflow automation, offboarding, and lifecycle management
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');
const { getTenantModels } = require('../utils/modelHelper');
const automationService = require('../services/automationService');
const vendorOffboardingService = require('../services/vendorOffboardingService');
const lifecycleAutomationScheduler = require('../services/lifecycleAutomationScheduler');

// Apply authentication to all routes
router.use(protect);

// =============================================================================
// VENDOR OFFBOARDING
// =============================================================================

// POST /api/automation/offboard-vendor/:id - Offboard a vendor
router.post('/offboard-vendor/:id', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { reason, notes, notifyStakeholders } = req.body;
        const tenantDbName = req.dbName;

        const result = await vendorOffboardingService.offboardVendor(
            req.params.id,
            { reason, notes, notifyStakeholders },
            tenantDbName,
            req.user._id,
            req.user.email
        );

        res.status(200).json({
            success: true,
            message: 'Vendor offboarded successfully',
            data: result
        });

    } catch (error) {
        console.error('Offboard vendor error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to offboard vendor'
        });
    }
});

// GET /api/automation/offboarding-candidates - Get vendors eligible for offboarding
router.get('/offboarding-candidates', authorizePermission('vendors_view'), async (req, res) => {
    try {
        const { daysInactive } = req.query;
        const tenantDbName = req.dbName;

        const candidates = await vendorOffboardingService.getOffboardingCandidates(
            tenantDbName,
            parseInt(daysInactive) || 365
        );

        res.status(200).json({
            success: true,
            data: candidates,
            count: candidates.length
        });

    } catch (error) {
        console.error('Get offboarding candidates error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve offboarding candidates'
        });
    }
});

// =============================================================================
// LIFECYCLE AUTOMATION
// =============================================================================

// POST /api/automation/trigger-auto-reassessment - Manually trigger auto-reassessment
router.post('/trigger-auto-reassessment', authorizePermission('assessments_manage'), async (req, res) => {
    try {
        const tenantDbName = req.dbName;

        await lifecycleAutomationScheduler.triggerAutoReassessment(tenantDbName);

        res.status(200).json({
            success: true,
            message: 'Auto-reassessment triggered successfully'
        });

    } catch (error) {
        console.error('Trigger auto-reassessment error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to trigger auto-reassessment'
        });
    }
});

// POST /api/automation/trigger-auto-archive - Manually trigger auto-archive
router.post('/trigger-auto-archive', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const tenantDbName = req.dbName;

        await lifecycleAutomationScheduler.triggerAutoArchive(tenantDbName);

        res.status(200).json({
            success: true,
            message: 'Auto-archive triggered successfully'
        });

    } catch (error) {
        console.error('Trigger auto-archive error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to trigger auto-archive'
        });
    }
});

// =============================================================================
// AUTOMATION RULES CRUD
// =============================================================================

// GET /api/automation/rules - Get all automation rules
router.get('/rules', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { AutomationRule } = getTenantModels(req);

        const rules = await AutomationRule.find()
            .populate('createdBy', 'name email')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: rules,
            count: rules.length
        });

    } catch (error) {
        console.error('Get automation rules error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve automation rules'
        });
    }
});

// POST /api/automation/rules - Create automation rule
router.post('/rules', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { AutomationRule } = getTenantModels(req);

        const ruleData = {
            ...req.body,
            createdBy: req.user._id
        };

        const rule = new AutomationRule(ruleData);
        await rule.save();

        res.status(201).json({
            success: true,
            message: 'Automation rule created successfully',
            data: rule
        });

    } catch (error) {
        console.error('Create automation rule error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create automation rule',
            error: error.message
        });
    }
});

// PUT /api/automation/rules/:id - Update automation rule
router.put('/rules/:id', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { AutomationRule } = getTenantModels(req);

        const rule = await AutomationRule.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: 'Automation rule not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Automation rule updated successfully',
            data: rule
        });

    } catch (error) {
        console.error('Update automation rule error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update automation rule'
        });
    }
});

// DELETE /api/automation/rules/:id - Delete automation rule
router.delete('/rules/:id', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { AutomationRule } = getTenantModels(req);

        const rule = await AutomationRule.findByIdAndDelete(req.params.id);

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: 'Automation rule not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Automation rule deleted successfully'
        });

    } catch (error) {
        console.error('Delete automation rule error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete automation rule'
        });
    }
});

// POST /api/automation/rules/:id/toggle - Toggle rule active status
router.post('/rules/:id/toggle', authorizePermission('vendors_manage'), async (req, res) => {
    try {
        const { AutomationRule } = getTenantModels(req);

        const rule = await AutomationRule.findById(req.params.id);

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: 'Automation rule not found'
            });
        }

        rule.isActive = !rule.isActive;
        await rule.save();

        res.status(200).json({
            success: true,
            message: `Automation rule ${rule.isActive ? 'activated' : 'deactivated'}`,
            data: rule
        });

    } catch (error) {
        console.error('Toggle automation rule error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to toggle automation rule'
        });
    }
});

module.exports = router;
