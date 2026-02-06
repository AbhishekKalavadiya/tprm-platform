const express = require('express');
const router = express.Router();
const asyncHandler = require('express-async-handler');
const { protect, authorize } = require('../middleware/auth');

// Models (Load dynamically to ensure connection reuse if needed, or require normally)
// Assuming models are global or passed via req in multi-tenant setup. 
// For Admin routes, we usually use the Main DB. For Tenant routes, we need Tenant DB context.
// However, Connectors are GLOBAL (Main DB). TenantConnectors are TENANT DB (or Main DB with tenantId).
// Based on architecture:
// CMConnector -> Main DB (GlobalCatalog)
// CMTenantConnector -> Tenant DB (Private Data)

/**
 * =============================================================================
 * SUPER ADMIN ROUTES (Global Definitions)
 * =============================================================================
 */

// @route   POST /api/admin/cm-connectors
// @desc    Create a new Global Connector Definition
// @access  Super Admin
router.post('/admin', protect, authorize('super_admin', 'Admin', 'Administrator'), asyncHandler(async (req, res) => {
    // Connectors are stored in the shared/main database, NOT the tenant DB.
    // We assume `mongoose.model('CMConnector')` is available globally or we load it.
    const { getMasterConnection } = require('../config/masterDb');
    const masterConn = await getMasterConnection();

    // Import Schema Directly
    const CMConnectorSchema = require('../models/schemas/cmConnectorSchema');
    const CMConnector = masterConn.models.CMConnector || masterConn.model('CMConnector', CMConnectorSchema);

    const { name, type, connectorKey, baseUrl, authType, supportedTiers } = req.body;

    const connector = await CMConnector.create({
        name,
        type,
        connectorKey,
        baseUrl,
        authType,
        supportedTiers,
        status: 'DRAFT',
        createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: connector });
}));

// @route   GET /api/admin/cm-connectors
// @desc    List all Global Connectors
// @access  Super Admin
router.get('/admin', protect, authorize('super_admin', 'Admin', 'Administrator'), asyncHandler(async (req, res) => {
    const { getMasterConnection } = require('../config/masterDb');
    const masterConn = await getMasterConnection();

    const CMConnectorSchema = require('../models/schemas/cmConnectorSchema');
    const CMConnector = masterConn.models.CMConnector || masterConn.model('CMConnector', CMConnectorSchema);

    const connectors = await CMConnector.find({}).sort({ createdAt: -1 });
    res.json({ success: true, data: connectors });
}));

// @route   POST /api/admin/cm-connectors/:id/fields
// @desc    Add a configuration field to a connector
// @access  Super Admin
router.post('/admin/:id/fields', protect, authorize('super_admin', 'Admin', 'Administrator'), asyncHandler(async (req, res) => {
    const { getMasterConnection } = require('../config/masterDb');
    const masterConn = await getMasterConnection();

    const CMConnectorFieldSchema = require('../models/schemas/cmConnectorFieldSchema');
    const CMConnectorField = masterConn.models.CMConnectorField || masterConn.model('CMConnectorField', CMConnectorFieldSchema);

    const { key, label, type, required, placeholder, description } = req.body;

    const field = await CMConnectorField.create({
        connectorId: req.params.id,
        key,
        label,
        type,
        required,
        placeholder,
        description
    });

    res.status(201).json({ success: true, data: field });
}));

/**
 * =============================================================================
 * TENANT ROUTES (Usage & Enablement)
 * =============================================================================
 */

// @route   GET /api/cm-connectors/available
// @desc    List connectors available for this tenant (based on Tier)
// @access  Private (Tenant)
router.get('/available', protect, asyncHandler(async (req, res) => {
    // 1. Get Global Connectors (Main DB)
    const { getMasterConnection } = require('../config/masterDb');
    const masterConn = await getMasterConnection();

    // Import RAW Schema Definition (Safe from Model state issues)
    const CMConnectorSchema = require('../models/schemas/cmConnectorSchema');

    // Register or Get Model on Master Connection
    const CMConnector = masterConn.models.CMConnector || masterConn.model('CMConnector', CMConnectorSchema);

    const allConnectors = await CMConnector.find({ status: { $in: ['ACTIVE', 'APPROVED', 'DRAFT'] } });

    const available = allConnectors;

    res.json({ success: true, data: available });
}));

// @route   GET /api/cm-connectors/:id/fields
// @desc    Get the required config fields for a specific connector
// @access  Private
router.get('/:id/fields', protect, asyncHandler(async (req, res) => {
    const { getMasterConnection } = require('../config/masterDb');
    const masterConn = await getMasterConnection();

    const CMConnectorSchema = require('../models/schemas/cmConnectorSchema');
    const CMConnectorFieldSchema = require('../models/schemas/cmConnectorFieldSchema');

    const CMConnector = masterConn.models.CMConnector || masterConn.model('CMConnector', CMConnectorSchema);
    const CMConnectorField = masterConn.models.CMConnectorField || masterConn.model('CMConnectorField', CMConnectorFieldSchema);

    const connector = await CMConnector.findById(req.params.id);
    let fields = await CMConnectorField.find({ connectorId: req.params.id }).sort({ createdAt: 1 });

    // Auto-inject API Key field if required and not manually defined
    if (connector && connector.authType === 'API_KEY') {
        const hasApiKey = fields.some(f => f.key === 'api_key');
        if (!hasApiKey) {
            fields.push({
                key: 'api_key',
                label: 'API Key',
                type: 'password',
                required: true,
                placeholder: 'Enter your API Key',
                description: `API Key for ${connector.name}`
            });
        }
    }

    res.json({ success: true, data: fields });
}));

// @route   POST /api/cm-connectors/:id/enable
// @desc    Enable a connector for the tenant (Store config)
// @access  Private
router.post('/:id/enable', protect, asyncHandler(async (req, res) => {
    // Tenant specific data goes into Tenant DB (req.tenantDb)
    const conn = req.tenantDb;
    const CMTenantConnectorSchema = require('../models/schemas/cmTenantConnectorSchema');
    const CMTenantConnector = conn.model('CMTenantConnector', CMTenantConnectorSchema);

    const { config } = req.body; // { "api_key": "..." }

    // Upsert the configuration
    const tenantConnector = await CMTenantConnector.findOneAndUpdate(
        { tenantId: req.user.tenantId, connectorId: req.params.id },
        {
            status: 'ACTIVE',
            config: config
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, data: tenantConnector });
}));

// @route   GET /api/cm-connectors/active
// @desc    Get my enabled connectors
// @access  Private
router.get('/active', protect, asyncHandler(async (req, res) => {
    const conn = req.tenantDb;
    const CMTenantConnectorSchema = require('../models/schemas/cmTenantConnectorSchema');
    const CMTenantConnector = conn.model('CMTenantConnector', CMTenantConnectorSchema);

    const active = await CMTenantConnector.find({ tenantId: req.user.tenantId });
    res.json({ success: true, data: active });
}));

module.exports = router;
