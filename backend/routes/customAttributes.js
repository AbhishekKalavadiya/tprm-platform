/**
 * =============================================================================
 * Custom Attributes API Routes
 * =============================================================================
 * 
 * CRUD operations for Custom Attributes and Attribute Groups.
 * Used by the Attribute Manager feature.
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getTenantModels } = require('../utils/modelHelper');

// All routes require authentication
router.use(protect);

// Admin-only middleware
const adminOnly = authorize('Administrator', 'Admin');

// =============================================================================
// GROUP ROUTES (MUST BE DEFINED BEFORE /:id ROUTES)
// =============================================================================

/**
 * @route   GET /api/custom-attributes/groups/list
 * @desc    Get all attribute groups
 * @access  Private
 */
router.get('/groups/list', async (req, res) => {
    try {
        const { AttributeGroup } = getTenantModels(req);
        const { entityType } = req.query;
        const filter = {};

        if (entityType && entityType !== 'All') {
            filter.$or = [{ entityType }, { entityType: 'All' }];
        }

        const groups = await AttributeGroup.find(filter).sort({ order: 1, name: 1 });
        res.json(groups);
    } catch (error) {
        console.error('Error fetching groups:', error);
        res.status(500).json({ message: 'Failed to fetch groups' });
    }
});

/**
 * @route   POST /api/custom-attributes/groups
 * @desc    Create new group
 * @access  Admin only
 */
router.post('/groups', adminOnly, async (req, res) => {
    try {
        const { AttributeGroup } = getTenantModels(req);
        const { name, description, entityType, order } = req.body;

        const group = new AttributeGroup({
            name,
            description,
            entityType: entityType || 'Vendor',
            order: order || 0
        });

        await group.save();
        res.status(201).json(group);
    } catch (error) {
        console.error('Error creating group:', error);
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Group with this name already exists' });
        }
        res.status(500).json({ message: 'Failed to create group' });
    }
});

/**
 * @route   PUT /api/custom-attributes/groups/:id
 * @desc    Update group
 * @access  Admin only
 */
router.put('/groups/:id', adminOnly, async (req, res) => {
    try {
        const { AttributeGroup } = getTenantModels(req);
        const group = await AttributeGroup.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            { new: true, runValidators: true }
        );

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        res.json(group);
    } catch (error) {
        console.error('Error updating group:', error);
        res.status(500).json({ message: 'Failed to update group' });
    }
});

/**
 * @route   DELETE /api/custom-attributes/groups/:id
 * @desc    Delete group
 * @access  Admin only
 */
router.delete('/groups/:id', adminOnly, async (req, res) => {
    try {
        const { CustomAttribute, AttributeGroup } = getTenantModels(req);

        // Check if any attributes use this group
        const attributesInGroup = await CustomAttribute.countDocuments({
            group: req.params.id
        });

        if (attributesInGroup > 0) {
            return res.status(400).json({
                message: `Cannot delete group with ${attributesInGroup} attributes. Move or delete attributes first.`
            });
        }

        const group = await AttributeGroup.findByIdAndDelete(req.params.id);

        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        res.json({ message: 'Group deleted successfully' });
    } catch (error) {
        console.error('Error deleting group:', error);
        res.status(500).json({ message: 'Failed to delete group' });
    }
});

// =============================================================================
// ATTRIBUTE ROUTES
// =============================================================================

/**
 * @route   GET /api/custom-attributes
 * @desc    Get all custom attributes for tenant
 * @access  Private
 */
router.get('/', async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const { entityType, status, group } = req.query;
        const filter = {};

        if (entityType && entityType !== 'All') {
            filter.$or = [{ entityType }, { entityType: 'All' }];
        }
        if (status) filter.status = status;
        if (group) filter.group = group;

        const attributes = await CustomAttribute.find(filter)
            .populate('group', 'name')
            .sort({ order: 1, createdAt: -1 });

        res.json(attributes);
    } catch (error) {
        console.error('Error fetching attributes:', error);
        res.status(500).json({ message: 'Failed to fetch attributes' });
    }
});

/**
 * @route   POST /api/custom-attributes
 * @desc    Create new attribute
 * @access  Admin only
 */
router.post('/', adminOnly, async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const {
            key,
            name,
            description,
            responseType,
            options,
            entityType,
            group,
            formulaConfig,
            validation,
            order
        } = req.body;

        // Generate key from name if not provided
        const attributeKey = key || name.toUpperCase().replace(/[^A-Z0-9]/g, '_');

        const attribute = new CustomAttribute({
            key: attributeKey,
            name,
            description,
            responseType,
            options,
            entityType: entityType || 'Vendor',
            group: group || undefined,
            formulaConfig,
            validation,
            order: order || 0,
            source: 'Custom',
            status: 'Active'
        });

        await attribute.save();
        await attribute.populate('group', 'name');

        res.status(201).json(attribute);
    } catch (error) {
        console.error('Error creating attribute:', error);
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Attribute with this key already exists' });
        }
        res.status(500).json({ message: error.message || 'Failed to create attribute' });
    }
});

/**
 * @route   GET /api/custom-attributes/:id
 * @desc    Get single attribute
 * @access  Private
 */
router.get('/:id', async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const attribute = await CustomAttribute.findById(req.params.id).populate('group', 'name');

        if (!attribute) {
            return res.status(404).json({ message: 'Attribute not found' });
        }

        res.json(attribute);
    } catch (error) {
        console.error('Error fetching attribute:', error);
        res.status(500).json({ message: 'Failed to fetch attribute' });
    }
});

/**
 * @route   PUT /api/custom-attributes/:id
 * @desc    Update attribute
 * @access  Admin only
 */
router.put('/:id', adminOnly, async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const attribute = await CustomAttribute.findById(req.params.id);

        if (!attribute) {
            return res.status(404).json({ message: 'Attribute not found' });
        }

        // Don't allow editing System attributes
        if (attribute.source === 'System') {
            return res.status(403).json({ message: 'Cannot modify system attributes' });
        }

        const allowedUpdates = ['name', 'description', 'options', 'group', 'formulaConfig', 'validation', 'order', 'entityType', 'responseType'];
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                attribute[field] = req.body[field];
            }
        });

        await attribute.save();
        await attribute.populate('group', 'name');

        res.json(attribute);
    } catch (error) {
        console.error('Error updating attribute:', error);
        res.status(500).json({ message: 'Failed to update attribute' });
    }
});

/**
 * @route   PATCH /api/custom-attributes/:id/toggle
 * @desc    Toggle attribute active/inactive status
 * @access  Admin only
 */
router.patch('/:id/toggle', adminOnly, async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const attribute = await CustomAttribute.findById(req.params.id);

        if (!attribute) {
            return res.status(404).json({ message: 'Attribute not found' });
        }

        attribute.status = attribute.status === 'Active' ? 'Inactive' : 'Active';
        await attribute.save();

        res.json(attribute);
    } catch (error) {
        console.error('Error toggling attribute:', error);
        res.status(500).json({ message: 'Failed to toggle attribute' });
    }
});

/**
 * @route   DELETE /api/custom-attributes/:id
 * @desc    Delete attribute
 * @access  Admin only
 */
router.delete('/:id', adminOnly, async (req, res) => {
    try {
        const { CustomAttribute } = getTenantModels(req);
        const attribute = await CustomAttribute.findById(req.params.id);

        if (!attribute) {
            return res.status(404).json({ message: 'Attribute not found' });
        }

        if (attribute.source === 'System') {
            return res.status(403).json({ message: 'Cannot delete system attributes' });
        }

        await attribute.deleteOne();
        res.json({ message: 'Attribute deleted successfully' });
    } catch (error) {
        console.error('Error deleting attribute:', error);
        res.status(500).json({ message: 'Failed to delete attribute' });
    }
});

module.exports = router;
