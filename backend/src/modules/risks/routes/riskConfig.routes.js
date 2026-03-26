/**
 * =============================================================================
 * Risk Configuration Routes (Risk Management Module)
 * =============================================================================
 * 
 * Admin routes for managing risk types, categories, and stages.
 * Includes seeding default configuration.
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

// Middleware
router.use(TenantResolver);
router.use(AuthGuard);

// =============================================================================
// Default Configuration Data
// =============================================================================

const DEFAULT_RISK_TYPES = [
    { name: 'Cybersecurity Risk', description: 'Risks related to information security and cyber threats', colorCode: '#DC2626', icon: 'shield-alert', sortOrder: 1, isDefault: true },
    { name: 'Data Privacy Risk', description: 'Risks related to personal data protection and privacy regulations', colorCode: '#7C3AED', icon: 'eye-off', sortOrder: 2, isDefault: true },
    { name: 'Operational Risk', description: 'Risks from inadequate or failed internal processes', colorCode: '#F59E0B', icon: 'settings', sortOrder: 3, isDefault: true },
    { name: 'Compliance Risk', description: 'Risks from violations of laws, regulations, or standards', colorCode: '#3B82F6', icon: 'scale', sortOrder: 4, isDefault: true },
    { name: 'Financial Risk', description: 'Risks related to financial loss or instability', colorCode: '#10B981', icon: 'dollar-sign', sortOrder: 5, isDefault: true },
    { name: 'Strategic Risk', description: 'Risks affecting business strategy and objectives', colorCode: '#6366F1', icon: 'target', sortOrder: 6, isDefault: true },
    { name: 'Reputational Risk', description: 'Risks that may damage reputation or brand', colorCode: '#EC4899', icon: 'alert-triangle', sortOrder: 7, isDefault: true },
    { name: 'Business Continuity Risk', description: 'Risks threatening business operations continuity', colorCode: '#8B5CF6', icon: 'activity', sortOrder: 8, isDefault: true },
    { name: 'Legal Risk', description: 'Risks from legal actions or contract disputes', colorCode: '#14B8A6', icon: 'file-text', sortOrder: 9, isDefault: true },
    { name: 'Technology Risk', description: 'Risks from technology failures or obsolescence', colorCode: '#F97316', icon: 'cpu', sortOrder: 10, isDefault: true }
];

const DEFAULT_RISK_CATEGORIES = {
    'Cybersecurity Risk': [
        'Access Control', 'Data Encryption', 'Network Security', 'Endpoint Security',
        'Vulnerability Management', 'Incident Response', 'Security Monitoring', 'Identity Management'
    ],
    'Data Privacy Risk': [
        'Personal Data Processing', 'Data Subject Rights', 'Cross-border Transfer',
        'Data Retention', 'Consent Management', 'Third-party Sharing'
    ],
    'Operational Risk': [
        'Process Failure', 'Resource Management', 'Supply Chain', 'Service Delivery',
        'Quality Control', 'Change Management'
    ],
    'Compliance Risk': [
        'Regulatory Compliance', 'Policy Adherence', 'Audit Findings',
        'Certification Requirements', 'Reporting Obligations'
    ],
    'Financial Risk': [
        'Credit Risk', 'Liquidity Risk', 'Market Risk', 'Fraud Risk', 'Financial Reporting'
    ],
    'Business Continuity Risk': [
        'Disaster Recovery', 'Business Continuity Planning', 'Crisis Management',
        'Backup and Recovery', 'Geographic Concentration'
    ]
};

const DEFAULT_RISK_STAGES = [
    { stageName: 'Identified', stageKey: 'identified', description: 'Risk has been identified', stageOrder: 1, colorCode: '#6B7280', icon: 'search', isTerminal: false, isDefault: true, allowedTransitions: ['under_assessment'] },
    { stageName: 'Under Assessment', stageKey: 'under_assessment', description: 'Risk is being evaluated', stageOrder: 2, colorCode: '#3B82F6', icon: 'clipboard', isTerminal: false, isDefault: true, allowedTransitions: ['awaiting_vendor_response'] },
    { stageName: 'Awaiting Vendor Response', stageKey: 'awaiting_vendor_response', description: 'Waiting for vendor to respond', stageOrder: 3, colorCode: '#F59E0B', icon: 'clock', isTerminal: false, isDefault: true, allowedTransitions: ['in_remediation'] },
    { stageName: 'In Remediation', stageKey: 'in_remediation', description: 'Vendor is working on fix', stageOrder: 4, colorCode: '#8B5CF6', icon: 'wrench', isTerminal: false, isDefault: true, allowedTransitions: ['pending_validation'] },
    { stageName: 'Pending Validation', stageKey: 'pending_validation', description: 'Vendor claims fix complete, awaiting validation', stageOrder: 5, colorCode: '#EC4899', icon: 'check-circle', isTerminal: false, isDefault: true, allowedTransitions: ['resolved', 'in_remediation'] },
    { stageName: 'Resolved', stageKey: 'resolved', description: 'Fix validated and risk resolved', stageOrder: 6, colorCode: '#10B981', icon: 'check', isTerminal: true, isDefault: true, allowedTransitions: ['reopened'] },
    { stageName: 'Accepted', stageKey: 'accepted', description: 'Risk formally accepted without remediation', stageOrder: 7, colorCode: '#6366F1', icon: 'thumbs-up', isTerminal: true, isDefault: true, allowedTransitions: ['reopened'] },
    { stageName: 'Closed', stageKey: 'closed', description: 'Risk closed permanently', stageOrder: 8, colorCode: '#374151', icon: 'x-circle', isTerminal: true, isDefault: true, allowedTransitions: [] },
    { stageName: 'Reopened', stageKey: 'reopened', description: 'Previously resolved risk reopened', stageOrder: 9, colorCode: '#EF4444', icon: 'rotate-ccw', isTerminal: false, isDefault: true, allowedTransitions: ['under_assessment', 'in_remediation'] }
];

// =============================================================================
// Risk Types
// =============================================================================

/**
 * GET /api/risk-config/types
 * List all risk types
 */
router.get('/types', RequirePermission('risks_view'), async (req, res) => {
    try {
        const RiskType = req.db.models.RiskType || require('../models/RiskType')(req.db);
        const types = await RiskType.find({ isActive: true }).sort({ sortOrder: 1 });

        res.status(200).json({
            success: true,
            data: { types }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risk-config/types
 * Create a risk type (Admin only)
 */
router.post('/types', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskType = req.db.models.RiskType || require('../models/RiskType')(req.db);
        const type = new RiskType(req.body);
        await type.save();

        res.status(201).json({
            success: true,
            message: 'Risk type created',
            data: { type }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/risk-config/types/:id
 * Update a risk type
 */
router.put('/types/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskType = req.db.models.RiskType || require('../models/RiskType')(req.db);
        const type = await RiskType.findByIdAndUpdate(req.params.id, req.body, { new: true });

        if (!type) {
            return res.status(404).json({ success: false, message: 'Risk type not found' });
        }

        res.status(200).json({
            success: true,
            message: 'Risk type updated',
            data: { type }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/risk-config/types/:id
 * Deactivate a risk type (soft delete)
 */
router.delete('/types/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskType = req.db.models.RiskType || require('../models/RiskType')(req.db);
        const type = await RiskType.findById(req.params.id);

        if (!type) {
            return res.status(404).json({ success: false, message: 'Risk type not found' });
        }

        if (type.isDefault) {
            return res.status(400).json({ success: false, message: 'Cannot delete default risk type' });
        }

        type.isActive = false;
        await type.save();

        res.status(200).json({
            success: true,
            message: 'Risk type deactivated'
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Risk Categories
// =============================================================================

/**
 * GET /api/risk-config/categories
 * List all risk categories (optionally filtered by type)
 */
router.get('/categories', RequirePermission('risks_view'), async (req, res) => {
    try {
        const RiskCategory = req.db.models.RiskCategory || require('../models/RiskCategory')(req.db);
        const query = { isActive: true };
        if (req.query.riskTypeId) {
            query.riskTypeId = req.query.riskTypeId;
        }

        const categories = await RiskCategory.find(query)
            .populate('riskTypeId', 'name colorCode')
            .sort({ sortOrder: 1 });

        res.status(200).json({
            success: true,
            data: { categories }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risk-config/categories
 * Create a risk category
 */
router.post('/categories', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskCategory = req.db.models.RiskCategory || require('../models/RiskCategory')(req.db);
        const category = new RiskCategory(req.body);
        await category.save();

        res.status(201).json({
            success: true,
            message: 'Risk category created',
            data: { category }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/risk-config/categories/:id
 */
router.put('/categories/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskCategory = req.db.models.RiskCategory || require('../models/RiskCategory')(req.db);
        const category = await RiskCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });

        if (!category) {
            return res.status(404).json({ success: false, message: 'Risk category not found' });
        }

        res.status(200).json({
            success: true,
            message: 'Risk category updated',
            data: { category }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/risk-config/categories/:id
 */
router.delete('/categories/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskCategory = req.db.models.RiskCategory || require('../models/RiskCategory')(req.db);
        const category = await RiskCategory.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });

        res.status(200).json({
            success: true,
            message: 'Risk category deactivated'
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Risk Stages
// =============================================================================

/**
 * GET /api/risk-config/stages
 * List all risk stages
 */
router.get('/stages', RequirePermission('risks_view'), async (req, res) => {
    try {
        const RiskStage = req.db.models.RiskStage || require('../models/RiskStage')(req.db);
        const stages = await RiskStage.find({ isActive: true }).sort({ stageOrder: 1 });

        res.status(200).json({
            success: true,
            data: { stages }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/risk-config/stages
 */
router.post('/stages', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskStage = req.db.models.RiskStage || require('../models/RiskStage')(req.db);
        const stage = new RiskStage(req.body);
        await stage.save();

        res.status(201).json({
            success: true,
            message: 'Risk stage created',
            data: { stage }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/risk-config/stages/:id
 */
router.put('/stages/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskStage = req.db.models.RiskStage || require('../models/RiskStage')(req.db);
        const stage = await RiskStage.findByIdAndUpdate(req.params.id, req.body, { new: true });

        if (!stage) {
            return res.status(404).json({ success: false, message: 'Risk stage not found' });
        }

        res.status(200).json({
            success: true,
            message: 'Risk stage updated',
            data: { stage }
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
});

// =============================================================================
// Seed Default Configuration
// =============================================================================

/**
 * POST /api/risk-config/seed
 * Seed default risk types, categories, and stages
 */
router.post('/seed', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const RiskType = req.db.models.RiskType || require('../models/RiskType')(req.db);
        const RiskCategory = req.db.models.RiskCategory || require('../models/RiskCategory')(req.db);
        const RiskStage = req.db.models.RiskStage || require('../models/RiskStage')(req.db);

        // Check if already seeded
        const existingTypes = await RiskType.countDocuments();
        if (existingTypes > 0 && !req.body.force) {
            return res.status(400).json({
                success: false,
                message: 'Configuration already exists. Pass force: true to reseed.'
            });
        }

        // Seed Risk Types
        const createdTypes = {};
        for (const typeData of DEFAULT_RISK_TYPES) {
            const type = await RiskType.findOneAndUpdate(
                { name: typeData.name },
                typeData,
                { upsert: true, new: true }
            );
            createdTypes[type.name] = type._id;
        }

        // Seed Risk Categories
        for (const [typeName, categories] of Object.entries(DEFAULT_RISK_CATEGORIES)) {
            const typeId = createdTypes[typeName];
            if (typeId) {
                for (let i = 0; i < categories.length; i++) {
                    await RiskCategory.findOneAndUpdate(
                        { riskTypeId: typeId, name: categories[i] },
                        { riskTypeId: typeId, name: categories[i], sortOrder: i + 1 },
                        { upsert: true, new: true }
                    );
                }
            }
        }

        // Seed Risk Stages
        for (const stageData of DEFAULT_RISK_STAGES) {
            await RiskStage.findOneAndUpdate(
                { stageKey: stageData.stageKey },
                stageData,
                { upsert: true, new: true }
            );
        }

        res.status(200).json({
            success: true,
            message: 'Default risk configuration seeded successfully',
            data: {
                types: Object.keys(createdTypes).length,
                categories: Object.values(DEFAULT_RISK_CATEGORIES).flat().length,
                stages: DEFAULT_RISK_STAGES.length
            }
        });
    } catch (error) {
        console.error('[Risk Config] Seed error:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
