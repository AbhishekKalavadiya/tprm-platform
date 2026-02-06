/**
 * =============================================================================
 * Audit Log Routes - View audit trail
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { authorizePermission } = require('../middleware/authorizePermission');
const { getTenantModels } = require('../utils/modelHelper');

router.use(protect);

// GET /api/audit-logs - Get audit logs (Admin and Auditor only)
router.get('/', authorizePermission('reports_view'), async (req, res) => {
    try {
        const { AuditLog, User } = getTenantModels(req);

        const query = {};

        // Filter by action type
        if (req.query.action) query.action = req.query.action;

        // Filter by resource type
        if (req.query.resourceType) query.resourceType = req.query.resourceType;

        // Filter by user
        if (req.query.userId) query.userId = req.query.userId;

        // Filter by date range
        if (req.query.startDate || req.query.endDate) {
            query.createdAt = {};
            if (req.query.startDate) query.createdAt.$gte = new Date(req.query.startDate);
            if (req.query.endDate) query.createdAt.$lte = new Date(req.query.endDate);
        }

        // Search in description
        if (req.query.search) {
            query.description = { $regex: req.query.search, $options: 'i' };
        }

        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const logs = await AuditLog.find(query)
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await AuditLog.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                logs,
                pagination: { page, limit, total, pages: Math.ceil(total / limit) }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving audit logs', error: error.message });
    }
});

// GET /api/audit-logs/resource/:type/:id - Get logs for specific resource
router.get('/resource/:type/:id', authorizePermission('reports_view'), async (req, res) => {
    try {
        const { AuditLog, User } = getTenantModels(req);

        const logs = await AuditLog.find({
            resourceType: req.params.type,
            resourceId: req.params.id
        })
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json({ success: true, data: { logs } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving logs', error: error.message });
    }
});

// GET /api/audit-logs/actions - Get list of action types
router.get('/actions', authorizePermission('reports_view'), async (req, res) => {
    try {
        const { AuditLog, User } = getTenantModels(req);

        const actions = await AuditLog.distinct('action', {});
        res.status(200).json({ success: true, data: { actions } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving actions', error: error.message });
    }
});

module.exports = router;


