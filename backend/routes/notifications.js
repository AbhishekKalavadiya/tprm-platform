/**
 * =============================================================================
 * Notification Routes
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const { getTenantModels } = require('../utils/modelHelper');
const { protect } = require('../middleware/auth');

router.use(protect);

// GET /api/notifications - Get all notifications for current user
router.get('/', async (req, res) => {
    try {
        const { Notification } = getTenantModels(req);

        const notifications = await Notification.find({
            tenantId: req.tenantId,
            recipient: req.user._id
        })
            .sort({ createdAt: -1 })
            .limit(50); // Limit to last 50

        const unreadCount = await Notification.countDocuments({
            tenantId: req.tenantId,
            recipient: req.user._id,
            isRead: false
        });

        res.status(200).json({ success: true, data: { notifications, unreadCount } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error retrieving notifications', error: error.message });
    }
});

// PUT /api/notifications/read-all - Mark all as read
router.put('/read-all', async (req, res) => {
    try {
        const { Notification } = getTenantModels(req);

        await Notification.updateMany(
            { recipient: req.user._id, isRead: false },
            { isRead: true }
        );
        res.status(200).json({ success: true, message: 'All notifications marked as read' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating notifications', error: error.message });
    }
});

// PUT /api/notifications/:id/read - Mark single as read
router.put('/:id/read', async (req, res) => {
    try {
        const { Notification } = getTenantModels(req);

        const notification = await Notification.findOne({ _id: req.params.id, recipient: req.user._id });
        if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });

        notification.isRead = true;
        await notification.save();

        res.status(200).json({ success: true, message: 'Notification marked as read', data: { notification } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating notification', error: error.message });
    }
});

module.exports = router;



