/**
 * =============================================================================
 * Tenant Config Routes
 * =============================================================================
 * Manage tenant-specific configurations for Scoring and Risk Formulas.
 * Stored in the Tenant Database.
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');
const TenantConfigSchema = require('../models/TenantConfig');

router.use(protect);

// =============================================================================
// Helper: Get or Create Config
// =============================================================================
const getTenantConfig = async (req) => {
    // Compile model against the current tenant DB connection
    const TenantConfig = req.tenantDb.model('TenantConfig', TenantConfigSchema);

    // We use the Tenant's Slug or ID. Since we are in the Tenant DB, 
    // we can just match by the tenantId provided in the token (req.tenantId).
    // Or simpler: since this is a singleton per Tenant DB, we can just findOne().

    let config = await TenantConfig.findOne({ tenantId: req.tenantId });

    if (!config) {
        // Create default if not exists
        config = new TenantConfig({
            tenantId: req.tenantId,
            scoringModels: [
                {
                    name: 'Standard Quantitative',
                    type: 'Quantitative',
                    description: 'Default 0-100 scoring',
                    levels: [
                        { label: 'Low', value: 0, minScore: 0, maxScore: 39, color: '#10b981' }, // Green
                        { label: 'Medium', value: 40, minScore: 40, maxScore: 79, color: '#f59e0b' }, // Amber
                        { label: 'High', value: 80, minScore: 80, maxScore: 89, color: '#ef4444' }, // Red
                        { label: 'Critical', value: 90, minScore: 90, maxScore: 100, color: '#7f1d1d' } // Dark Red
                    ],
                    isDefault: true
                }
            ],
            riskFormulas: [
                {
                    name: 'Weighted Average',
                    type: 'Weighted Average',
                    isDefault: true
                }
            ],
            riskFactorWeights: {
                industry: 20,
                dataElements: 25,
                assessmentScore: 30,
                contractValue: 15,
                compliance: 10
            }
        });
        await config.save();
    }
    return config;
};

// =============================================================================
// GET /api/tenant-config
// =============================================================================
router.get('/', async (req, res) => {
    try {
        const config = await getTenantConfig(req);
        res.status(200).json({ success: true, data: config });
    } catch (error) {
        console.error('Get tenant config error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving configuration' });
    }
});

// =============================================================================
// PUT /api/tenant-config/scoring
// =============================================================================
router.put('/scoring',
    authorizePermission('settings_manage'),
    [
        body('scoringModels').isArray().withMessage('Scoring Models must be an array')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ success: false, errors: errors.array() });
            }

            const TenantConfig = req.tenantDb.model('TenantConfig', TenantConfigSchema);
            let config = await TenantConfig.findOne({ tenantId: req.tenantId });

            if (!config) {
                config = new TenantConfig({ tenantId: req.tenantId });
            }

            config.scoringModels = req.body.scoringModels;
            config.updatedBy = req.user._id;

            await config.save();

            res.status(200).json({ success: true, data: config, message: 'Scoring models updated' });
        } catch (error) {
            console.error('Update scoring error:', error);
            res.status(500).json({ success: false, message: 'Error updating scoring models' });
        }
    }
);

// =============================================================================
// PUT /api/tenant-config/formulas
// =============================================================================
router.put('/formulas',
    authorizePermission('settings_manage'),
    [
        body('riskFormulas').isArray().withMessage('Risk Formulas must be an array')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ success: false, errors: errors.array() });
            }

            const TenantConfig = req.tenantDb.model('TenantConfig', TenantConfigSchema);
            let config = await TenantConfig.findOne({ tenantId: req.tenantId });

            if (!config) {
                config = new TenantConfig({ tenantId: req.tenantId });
            }

            config.riskFormulas = req.body.riskFormulas;
            config.updatedBy = req.user._id;

            await config.save();

            res.status(200).json({ success: true, data: config, message: 'Formulas updated' });
        } catch (error) {
            console.error('Update formula error:', error);
            res.status(500).json({ success: false, message: 'Error updating formulas' });
        }
    }
);
// =============================================================================
// PUT /api/tenant-config/weights
// =============================================================================
router.put('/weights',
    authorizePermission('settings_manage'),
    [
        body('riskFactorWeights').isObject().withMessage('Risk Factor Weights must be an object')
    ],
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ success: false, errors: errors.array() });
            }

            const TenantConfig = req.tenantDb.model('TenantConfig', TenantConfigSchema);
            let config = await TenantConfig.findOne({ tenantId: req.tenantId });

            if (!config) {
                config = new TenantConfig({ tenantId: req.tenantId });
            }

            config.riskFactorWeights = req.body.riskFactorWeights;
            config.updatedBy = req.user._id;

            await config.save();

            res.status(200).json({ success: true, data: config, message: 'Risk factor weights updated' });
        } catch (error) {
            console.error('Update weights error:', error);
            res.status(500).json({ success: false, message: 'Error updating risk factor weights' });
        }
    }
);

module.exports = router;
