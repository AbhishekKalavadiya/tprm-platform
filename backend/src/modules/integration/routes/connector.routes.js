/**
 * =============================================================================
 * Connector Routes (Integration Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;
const { getMasterConnection } = require('../../../../config/masterDb');

// Schemas (assuming they are in models/schemas or we load dynamically via connection)
// If models are already registered, we use them. If not, we might need path.
// For migration safety, we assume getMasterConnection registers models or we use generic access.

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

// --- ADMIN ROUTES (Global) ---
router.post('/admin', RequirePermission('settings_manage'), async (req, res) => {
    try {
        // Global Admin creating a new connector def
        const masterConn = await getMasterConnection();
        const CMConnectorFactory = require('../models/CMConnector');
        const ConnectorModel = CMConnectorFactory(masterConn);

        const connector = await ConnectorModel.create({ ...req.body, status: 'DRAFT', createdBy: req.user._id });
        res.status(201).json({ success: true, data: connector });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/admin', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const CMConnectorFactory = require('../models/CMConnector');
        const ConnectorModel = CMConnectorFactory(masterConn);
        const connectors = await ConnectorModel.find({}).sort({ createdAt: -1 });
        res.json({ success: true, count: connectors.length, data: { connectors } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/admin/:id/fields', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const CMConnectorFieldFactory = require('../models/CMConnectorField');
        const FieldModel = CMConnectorFieldFactory(masterConn);
        const field = await FieldModel.create({ connectorId: req.params.id, ...req.body });
        res.status(201).json({ success: true, data: field });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// --- TENANT ROUTES (Usage) ---

router.get('/available', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const CMConnectorFactory = require('../models/CMConnector');
        const ConnectorModel = CMConnectorFactory(masterConn);
        const connectors = await ConnectorModel.find({ status: { $in: ['ACTIVE', 'APPROVED', 'DRAFT'] } }); // DRAFT for dev
        res.json({ success: true, count: connectors.length, data: { available: connectors } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/:id/fields', async (req, res) => {
    try {
        const masterConn = await getMasterConnection();
        const CMConnectorFactory = require('../models/CMConnector');
        const CMConnectorFieldFactory = require('../models/CMConnectorField');
        const ConnectorModel = CMConnectorFactory(masterConn);
        const FieldModel = CMConnectorFieldFactory(masterConn);

        const connector = await ConnectorModel.findById(req.params.id);
        const fields = await FieldModel.find({ connectorId: req.params.id }).sort({ createdAt: 1 });

        if (connector && connector.authType === 'API_KEY' && !fields.some(f => f.key === 'api_key')) {
            fields.push({ key: 'api_key', label: 'API Key', type: 'password', required: true });
        }

        res.json({ success: true, count: fields.length, data: { fields } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.post('/:id/enable', async (req, res) => {
    try {
        const CMTenantConnectorFactory = require('../models/CMTenantConnector');
        const CMTenantConnector = CMTenantConnectorFactory(req.db);
        const { config } = req.body;

        const result = await CMTenantConnector.findOneAndUpdate(
            { tenantId: req.user.tenantId, connectorId: req.params.id },
            { status: 'ACTIVE', config },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

router.get('/active', async (req, res) => {
    try {
        const CMTenantConnectorFactory = require('../models/CMTenantConnector');
        const CMTenantConnector = CMTenantConnectorFactory(req.db);
        const active = await CMTenantConnector.find({ tenantId: req.user.tenantId });
        res.json({ success: true, count: active.length, data: { active } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
