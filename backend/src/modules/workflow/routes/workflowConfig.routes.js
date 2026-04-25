/**
 * =============================================================================
 * Workflow Config Routes
 * =============================================================================
 *
 * GET  /api/workflow-config  — Get tenant's workflow config (auto-creates default if none)
 * PUT  /api/workflow-config  — Update stage settings
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

/**
 * GET /api/workflow-config
 */
router.get('/', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const WorkflowConfigFactory = require('../models/WorkflowConfig');
        const WorkflowConfig = WorkflowConfigFactory(req.db);
        const { DEFAULT_STAGES } = WorkflowConfigFactory;

        let config = await WorkflowConfig.findOne().lean();

        if (!config) {
            config = await WorkflowConfig.create({
                stages: DEFAULT_STAGES,
                updatedBy: req.user._id,
            });
            config = config.toObject();
        }

        res.json({ success: true, data: config });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/workflow-config
 * Body: { stages: [...] }
 */
router.put('/', RequirePermission('vendors_manage'), async (req, res) => {
    try {
        const WorkflowConfigFactory = require('../models/WorkflowConfig');
        const WorkflowConfig = WorkflowConfigFactory(req.db);
        const { DEFAULT_STAGES } = WorkflowConfigFactory;

        const { stages } = req.body;
        if (!stages || !Array.isArray(stages)) {
            return res.status(400).json({ success: false, message: 'stages array is required' });
        }

        let config = await WorkflowConfig.findOne();

        if (!config) {
            config = new WorkflowConfig({
                stages: DEFAULT_STAGES,
                updatedBy: req.user._id,
            });
        }

        // Update only the settings for each stage (preserve keys, labels, positions)
        for (const incoming of stages) {
            const existing = config.stages.find(s => s.key === incoming.key);
            if (existing && incoming.settings) {
                Object.assign(existing.settings, incoming.settings);
            }
        }

        config.updatedBy = req.user._id;
        await config.save();

        res.json({ success: true, data: config });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
