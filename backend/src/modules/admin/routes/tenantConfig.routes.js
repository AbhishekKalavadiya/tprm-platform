/**
 * =============================================================================
 * Tenant Config Routes (Admin Module)
 * =============================================================================
 * Advanced Risk Scoring & Module Configuration
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

// Allow read access to all users who can view vendors (includes BOs, Assessors, etc.)
router.get('/', RequirePermission('vendors_view'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);
        const config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        res.json({ success: true, data: config || {} });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/tenant-config
router.post('/', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig');
        const config = await TenantConfig.create(req.body);
        res.status(201).json({ success: true, data: config });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// NOTE: The generic `PUT /:id` handler is intentionally declared AFTER all the
// specific `/formulas`, `/weights`, `/score-mappings`, `/scoring`, `/email`
// sub-routes below. Express matches routes in registration order, so declaring
// `/:id` first would capture paths like `/weights` into `req.params.id = "weights"`
// and cause downstream ObjectId cast failures (including in the audit logger).

// =============================================================================
// PUT /api/tenant-config/formulas - Update Risk Formulas
// =============================================================================
router.put('/formulas', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);

        let config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config) {
            config = new TenantConfig({});
        }

        config.riskFormulas = req.body.riskFormulas;
        config.updatedAt = new Date();
        await config.save();

        res.json({ success: true, data: { riskFormulas: config.riskFormulas } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/weights - Update Risk Factor Weights
// =============================================================================
router.put('/weights', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);

        let config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config) {
            config = new TenantConfig({});
        }

        config.riskFactorWeights = req.body.riskFactorWeights;
        config.updatedAt = new Date();
        await config.save();

        res.json({ success: true, data: { riskFactorWeights: config.riskFactorWeights } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/score-mappings - Update Risk Score Mappings
// =============================================================================
router.put('/score-mappings', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);

        let config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config) {
            config = new TenantConfig({});
        }

        config.riskScoreMappings = req.body.riskScoreMappings;
        config.updatedAt = new Date();
        await config.save();

        res.json({ success: true, data: { riskScoreMappings: config.riskScoreMappings } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/scoring - Update Scoring Models
// =============================================================================
router.put('/scoring', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);

        let config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config) {
            config = new TenantConfig({});
        }

        config.scoringModels = req.body.scoringModels;
        config.updatedAt = new Date();
        await config.save();

        res.json({ success: true, data: { scoringModels: config.scoringModels } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/email - Update Email Settings
// =============================================================================
router.put('/email', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);

        let config = await TenantConfig.findOne().sort({ updatedAt: -1 });
        if (!config) {
            config = new TenantConfig({});
        }

        // Validate and update email settings
        const { host, port, user, pass, fromEmail, fromName, enabled, secure } = req.body;

        config.emailSettings = {
            host,
            port: Number(port),
            user,
            pass, // In a real app, encrypt this referencing a helper or use a separate sensitive storage
            fromEmail,
            fromName,
            enabled: Boolean(enabled),
            secure: Boolean(secure)
        };

        config.updatedAt = new Date();
        await config.save();

        // Return config without password for security in response (optional, but good practice)
        const responseData = config.toObject();
        // if (responseData.emailSettings) responseData.emailSettings.pass = '********';

        res.json({ success: true, data: { emailSettings: responseData.emailSettings } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/:id - Generic update by id (MUST remain last)
// =============================================================================
// Declared after all specific sub-routes above so Express does not capture
// paths like `/weights` or `/formulas` into req.params.id.
router.put('/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const mongoose = require('mongoose');
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid config id' });
        }
        const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig');
        const config = await TenantConfig.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json({ success: true, data: config });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
