/**
 * =============================================================================
 * Security Domain Routes
 * =============================================================================
 *
 * CRUD for security domains used to tag questionnaire questions.
 * Mounted at /api/security-domains
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

function getDomainModel(db) {
    return db.models.SecurityDomain || require('../models/SecurityDomain')(db);
}

/**
 * GET /api/security-domains
 * List all domains (any authenticated user can read)
 */
router.get('/', async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const domains = await Domain.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();
        res.json({ success: true, data: domains });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/security-domains/all (includes inactive)
 */
router.get('/all', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const domains = await Domain.find().sort({ order: 1, name: 1 }).lean();
        res.json({ success: true, data: domains });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/security-domains
 * Create a new domain (admin only)
 */
router.post('/', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const { name, description, icon, order } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: 'Domain name is required' });
        }

        const existing = await Domain.findOne({ name: name.trim() });
        if (existing) {
            return res.status(409).json({ success: false, message: 'A domain with this name already exists' });
        }

        const domain = await Domain.create({
            name: name.trim(),
            description: description || '',
            icon: icon || 'Shield',
            order: order ?? (await Domain.countDocuments()),
            createdBy: req.user._id
        });
        res.status(201).json({ success: true, data: domain });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * PUT /api/security-domains/:id
 * Update a domain
 */
router.put('/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const { name, description, icon, order, isActive } = req.body;

        const domain = await Domain.findById(req.params.id);
        if (!domain) return res.status(404).json({ success: false, message: 'Domain not found' });

        if (name !== undefined) domain.name = name.trim();
        if (description !== undefined) domain.description = description;
        if (icon !== undefined) domain.icon = icon;
        if (order !== undefined) domain.order = order;
        if (isActive !== undefined) domain.isActive = isActive;

        await domain.save();
        res.json({ success: true, data: domain });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: 'A domain with this name already exists' });
        }
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * DELETE /api/security-domains/:id
 */
router.delete('/:id', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const domain = await Domain.findByIdAndDelete(req.params.id);
        if (!domain) return res.status(404).json({ success: false, message: 'Domain not found' });
        res.json({ success: true, message: 'Domain deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * POST /api/security-domains/reorder
 * Bulk update order
 */
router.post('/reorder', RequirePermission('settings_manage'), async (req, res) => {
    try {
        const Domain = getDomainModel(req.db);
        const { orderedIds } = req.body; // array of domain IDs in desired order
        if (!Array.isArray(orderedIds)) {
            return res.status(400).json({ success: false, message: 'orderedIds array required' });
        }

        const ops = orderedIds.map((id, index) => ({
            updateOne: { filter: { _id: id }, update: { order: index } }
        }));
        await Domain.bulkWrite(ops);
        res.json({ success: true, message: 'Domains reordered' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
