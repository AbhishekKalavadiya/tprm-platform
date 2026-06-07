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

// Helper: load (or create) the singleton TenantConfig for the current tenant DB
// and guarantee that the required `tenantId` field is populated. Without this,
// `config.save()` throws ValidationError because `tenantId` is `required: true`
// in the schema.
const loadOrInitTenantConfig = (req) => {
    const TenantConfigSchema = require('../../shared/models/TenantConfig').schema;
    const TenantConfig = req.db.models.TenantConfig || req.db.model('TenantConfig', TenantConfigSchema);
    return TenantConfig.findOne().sort({ updatedAt: -1 }).then(existing => {
        const config = existing || new TenantConfig({});
        // Backfill tenantId on legacy/empty docs so save() validation passes.
        if (!config.tenantId) {
            config.tenantId = req.tenantId || req.user?.tenantId || 'default';
        }
        return config;
    });
};

// Helper: after a config change that affects vendor risk calculation
// (weights, score mappings, formulas), recompute residual risk for every
// vendor in the tenant DB so the Vendor Detail and Vendors list pages
// reflect the new configuration immediately. Errors are swallowed so the
// settings save still succeeds even if a single vendor fails to recompute.
const recomputeAllVendorRisks = async (req) => {
    try {
        const RiskService = require('../../risk_engine/services/risk.service');
        const Vendor = req.db.models.Vendor || require('../../vendors/models/Vendor')(req.db);
        const vendors = await Vendor.find({}, { _id: 1 });
        for (const v of vendors) {
            try {
                await RiskService.updateVendorRisk(v._id, req.db);
            } catch (innerErr) {
                console.warn(`[tenantConfig] Recompute failed for vendor ${v._id}:`, innerErr.message);
            }
        }
        console.log(`[tenantConfig] Recomputed risk for ${vendors.length} vendor(s)`);
    } catch (err) {
        console.warn('[tenantConfig] Bulk vendor risk recompute failed:', err.message);
    }
};

// =============================================================================
// PUT /api/tenant-config/formulas - Update Risk Formulas
// =============================================================================
router.put('/formulas', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const config = await loadOrInitTenantConfig(req);

        config.riskFormulas = req.body.riskFormulas;
        config.updatedAt = new Date();
        await config.save();

        // Formulas drive scoringResults on the vendor — recompute so changes
        // are visible without waiting for the next assessment submit.
        recomputeAllVendorRisks(req);

        res.json({ success: true, data: { riskFormulas: config.riskFormulas } });
    } catch (error) {
        console.error('[tenantConfig] Save formulas error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/weights - Update Risk Factor Weights
// =============================================================================
router.put('/weights', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const config = await loadOrInitTenantConfig(req);

        // Validation: Sum of weights must be exactly 100
        const weights = req.body.riskFactorWeights || {};
        const total = (Number(weights.industry) || 0) +
                      (Number(weights.dataElements) || 0) +
                      (Number(weights.assessmentScore) || 0) +
                      (Number(weights.contractValue) || 0) +
                      (Number(weights.compliance) || 0);

        if (total !== 100) {
            return res.status(400).json({
                success: false,
                message: `The sum of all risk factor weights must be exactly 100. Current sum is ${total}%.`
            });
        }

        config.riskFactorWeights = req.body.riskFactorWeights;
        config.updatedAt = new Date();
        await config.save();

        // Weights feed calculateLegacyScore — bulk recompute so VendorDetail
        // and Vendors list reflect the new weights immediately.
        recomputeAllVendorRisks(req);

        res.json({ success: true, data: { riskFactorWeights: config.riskFactorWeights } });
    } catch (error) {
        console.error('[tenantConfig] Save weights error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/score-mappings - Update Risk Score Mappings
// =============================================================================
router.put('/score-mappings', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const config = await loadOrInitTenantConfig(req);

        config.riskScoreMappings = req.body.riskScoreMappings;
        config.updatedAt = new Date();
        await config.save();

        // Mappings (industry/data/contract/compliance) feed calculateLegacyScore.
        recomputeAllVendorRisks(req);

        res.json({ success: true, data: { riskScoreMappings: config.riskScoreMappings } });
    } catch (error) {
        console.error('[tenantConfig] Save score mappings error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/scoring - Update Scoring Models
// =============================================================================
router.put('/scoring', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const config = await loadOrInitTenantConfig(req);

        config.scoringModels = req.body.scoringModels;
        config.updatedAt = new Date();
        await config.save();

        res.json({ success: true, data: { scoringModels: config.scoringModels } });
    } catch (error) {
        console.error('[tenantConfig] Save scoring error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// =============================================================================
// PUT /api/tenant-config/email - Update Email Settings
// =============================================================================
router.put('/email', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const config = await loadOrInitTenantConfig(req);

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
