/**
 * =============================================================================
 * Audit Log Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import AuditLog from '../models/AuditLog';
import { protect } from '../middleware/auth';
import { authorizePermission } from '../middleware/authorizePermission';

const router = Router();

router.use(protect);

// GET /api/audit-logs
router.get('/', authorizePermission('reports_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const query: any = { tenantId: req.tenantId };

        if (req.query.action) query.action = req.query.action;
        if (req.query.resourceType) query.resourceType = req.query.resourceType;
        if (req.query.userId) query.userId = req.query.userId;

        if (req.query.startDate || req.query.endDate) {
            query.createdAt = {};
            if (req.query.startDate) query.createdAt.$gte = new Date(req.query.startDate as string);
            if (req.query.endDate) query.createdAt.$lte = new Date(req.query.endDate as string);
        }

        if (req.query.search) {
            query.description = { $regex: req.query.search, $options: 'i' };
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const skip = (page - 1) * limit;

        const logs = await AuditLog.find(query)
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await AuditLog.countDocuments(query);

        res.status(200).json({
            success: true,
            data: { logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving audit logs', error: error.message });
    }
});

// GET /api/audit-logs/resource/:type/:id
router.get('/resource/:type/:id', authorizePermission('reports_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const logs = await AuditLog.find({
            tenantId: req.tenantId,
            resourceType: req.params.type,
            resourceId: req.params.id
        })
            .populate('userId', 'name email')
            .sort({ createdAt: -1 })
            .limit(100);

        res.status(200).json({ success: true, data: { logs } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving logs', error: error.message });
    }
});

// GET /api/audit-logs/actions
router.get('/actions', authorizePermission('reports_view'), async (req: Request, res: Response): Promise<void> => {
    try {
        const actions = await AuditLog.distinct('action', { tenantId: req.tenantId });
        res.status(200).json({ success: true, data: { actions } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving actions', error: error.message });
    }
});

export default router;
