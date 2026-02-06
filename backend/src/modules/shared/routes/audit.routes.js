/**
 * =============================================================================
 * Audit Routes (Shared Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const AuthGuardModule = require('../../../security/middleware/AuthGuard');
const AuthGuard = AuthGuardModule.AuthGuard;
const RequirePermission = AuthGuardModule.RequirePermission;

const AuditLogFactory = require('../models/AuditLog');

router.use(TenantResolver);
router.use(AuthGuard);

// GET /api/audit-logs
router.get('/', RequirePermission('reports_view'), async (req, res) => {
    try {
        const AuditLog = AuditLogFactory(req.db);
        const query = {};

        if (req.query.action) query.action = req.query.action;
        if (req.query.resourceType) query.resourceType = req.query.resourceType;
        if (req.query.userId) query.userId = req.query.userId;
        if (req.query.startDate || req.query.endDate) {
            query.createdAt = {};
            if (req.query.startDate) query.createdAt.$gte = new Date(req.query.startDate);
            if (req.query.endDate) query.createdAt.$lte = new Date(req.query.endDate);
        }
        if (req.query.search) {
            query.description = { $regex: req.query.search, $options: 'i' };
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const logs = await AuditLog.find(query)
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await AuditLog.countDocuments(query);

        res.json({
            success: true,
            count: logs.length,
            data: { logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET /api/audit-logs/resource/:type/:id
router.get('/resource/:type/:id', RequirePermission('reports_view'), async (req, res) => {
    try {
        const AuditLog = AuditLogFactory(req.db);
        const logs = await AuditLog.find({ resourceType: req.params.type, resourceId: req.params.id })
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .limit(100);
        res.json({ success: true, data: { logs } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
