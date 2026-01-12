/**
 * =============================================================================
 * Notification Routes (TypeScript)
 * =============================================================================
 */

import { Router, Request, Response } from 'express';
import Notification from '../models/Notification';
import { protect } from '../middleware/auth';

const router = Router();

router.use(protect);

// GET /api/notifications
router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
        const notifications = await Notification.find({
            tenantId: req.tenantId,
            recipient: req.user!._id
        })
            .sort({ createdAt: -1 })
            .limit(50);

        const unreadCount = await Notification.countDocuments({
            tenantId: req.tenantId,
            recipient: req.user!._id,
            isRead: false
        });

        res.status(200).json({ success: true, data: { notifications, unreadCount } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error retrieving notifications', error: error.message });
    }
});

// PUT /api/notifications/read-all
router.put('/read-all', async (req: Request, res: Response): Promise<void> => {
    try {
        await Notification.updateMany(
            { tenantId: req.tenantId, recipient: req.user!._id, isRead: false },
            { isRead: true }
        );
        res.status(200).json({ success: true, message: 'All notifications marked as read' });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error updating notifications', error: error.message });
    }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', async (req: Request, res: Response): Promise<void> => {
    try {
        const notification = await Notification.findOne({ _id: req.params.id, recipient: req.user!._id });
        if (!notification) {
            res.status(404).json({ success: false, message: 'Notification not found' });
            return;
        }

        notification.isRead = true;
        await notification.save();

        res.status(200).json({ success: true, message: 'Notification marked as read', data: { notification } });
    } catch (error: any) {
        res.status(500).json({ success: false, message: 'Error updating notification', error: error.message });
    }
});

export default router;
