/**
 * =============================================================================
 * Custom Attributes Routes (Shared Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard, RequirePermission } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

// ===========================
// GROUPS ROUTES
// ===========================

// GET /api/custom-attributes/groups/list - List all groups
router.get('/groups/list', async (req, res) => {
    try {
        const { AttributeGroup: GroupModel } = require('../models/CustomAttribute');
        const AttributeGroupSchema = require('../models/CustomAttribute').AttributeGroup.schema;

        const AttributeGroup = req.db.models.AttributeGroup || req.db.model('AttributeGroup', AttributeGroupSchema);

        const filter = {};
        if (req.query.entityType && req.query.entityType !== 'All') {
            filter.$or = [{ entityType: req.query.entityType }, { entityType: 'All' }];
        }

        const groups = await AttributeGroup.find(filter).sort({ order: 1 });
        res.json({ success: true, count: groups.length, data: { groups } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/custom-attributes/groups - Create group
router.post('/groups', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { AttributeGroup } = require('../models/CustomAttribute');
        const GroupModel = AttributeGroup(req.db);
        const group = await GroupModel.create(req.body);
        res.status(201).json({ success: true, message: 'Group created', data: { group } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/custom-attributes/groups/:id - Update group
router.put('/groups/:id', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { AttributeGroup } = require('../models/CustomAttribute');
        const GroupModel = AttributeGroup(req.db);
        const group = await GroupModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
        res.json({ success: true, message: 'Group updated', data: { group } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE /api/custom-attributes/groups/:id - Delete group
router.delete('/groups/:id', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { AttributeGroup } = require('../models/CustomAttribute');
        const GroupModel = AttributeGroup(req.db);
        const group = await GroupModel.findByIdAndDelete(req.params.id);
        if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
        res.json({ success: true, message: 'Group deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ===========================
// ATTRIBUTES ROUTES
// ===========================

// GET /api/custom-attributes - List all attributes
router.get('/', async (req, res) => {
    try {
        const CustomAttributeSchema = require('../models/CustomAttribute').CustomAttribute.schema;
        const CustomAttribute = req.db.models.CustomAttribute || req.db.model('CustomAttribute', CustomAttributeSchema);

        const filter = {};
        if (req.query.entityType && req.query.entityType !== 'All') {
            filter.$or = [{ entityType: req.query.entityType }, { entityType: 'All' }];
        }
        if (req.query.status) filter.status = req.query.status;

        const { AttributeGroup: AttributeGroupFactory } = require('../models/CustomAttribute');
        AttributeGroupFactory(req.db); // Ensure group model is registered for population

        const attributes = await CustomAttribute.find(filter).populate('group', 'name').sort({ order: 1 });
        res.json({ success: true, count: attributes.length, data: { attributes } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/custom-attributes - Create attribute
router.post('/', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { CustomAttribute: CustomAttributeFactory } = require('../models/CustomAttribute');
        const CustomAttribute = CustomAttributeFactory(req.db);
        const attribute = await CustomAttribute.create(req.body);
        res.status(201).json({ success: true, message: 'Attribute created', data: { attribute } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/custom-attributes/:id - Update attribute
router.put('/:id', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { CustomAttribute: CustomAttributeFactory } = require('../models/CustomAttribute');
        const CustomAttribute = CustomAttributeFactory(req.db);
        const attribute = await CustomAttribute.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!attribute) return res.status(404).json({ success: false, message: 'Attribute not found' });
        res.json({ success: true, message: 'Attribute updated', data: { attribute } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE /api/custom-attributes/:id - Delete attribute
router.delete('/:id', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { CustomAttribute: CustomAttributeFactory } = require('../models/CustomAttribute');
        const CustomAttribute = CustomAttributeFactory(req.db);
        const attribute = await CustomAttribute.findByIdAndDelete(req.params.id);
        if (!attribute) return res.status(404).json({ success: false, message: 'Attribute not found' });
        res.json({ success: true, message: 'Attribute deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/custom-attributes/:id/status - Toggle attribute status
router.put('/:id/status', RequirePermission('attributes_manage'), async (req, res) => {
    try {
        const { CustomAttribute: CustomAttributeFactory } = require('../models/CustomAttribute');
        const CustomAttribute = CustomAttributeFactory(req.db);
        const attribute = await CustomAttribute.findById(req.params.id);
        if (!attribute) return res.status(404).json({ success: false, message: 'Attribute not found' });

        attribute.status = attribute.status === 'Active' ? 'Inactive' : 'Active';
        await attribute.save();
        res.json({ success: true, message: `Attribute ${attribute.status.toLowerCase()}`, data: { attribute } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;

