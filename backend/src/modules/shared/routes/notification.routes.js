/**
 * =============================================================================
 * Notification Routes (Shared Module)
 * =============================================================================
 */

const express = require('express');
const router = express.Router();
const TenantResolver = require('../../../security/middleware/TenantResolver');
const { AuthGuard } = require('../../../security/middleware/AuthGuard');

router.use(TenantResolver);
router.use(AuthGuard);

// GET /api/notifications - Get user's notifications
router.get('/', async (req, res) => {
    try {
        const NotificationSchema = require('../models/Notification').schema;
        const Notification = req.db.models.Notification || req.db.model('Notification', NotificationSchema);

        const notifications = await Notification.find({ recipient: req.user._id })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        // Normalize 'isRead' to 'read' for frontend compatibility
        const normalizedNotifications = notifications.map(n => ({
            ...n,
            read: n.isRead || n.read || false
        }));

        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            $or: [{ isRead: false }, { read: false }]
        });

        res.json({ success: true, data: { notifications: normalizedNotifications, unreadCount } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/notifications/:id/read - Mark single notification as read
router.put('/:id/read', async (req, res) => {
    try {
        const NotificationSchema = require('../models/Notification').schema;
        const Notification = req.db.models.Notification || req.db.model('Notification', NotificationSchema);

        await Notification.findByIdAndUpdate(req.params.id, {
            isRead: true,
            read: true,
            readAt: new Date()
        });

        res.json({ success: true, message: 'Notification marked as read' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// PUT /api/notifications/read-all - Mark all notifications as read
router.put('/read-all', async (req, res) => {
    try {
        const NotificationSchema = require('../models/Notification').schema;
        const Notification = req.db.models.Notification || req.db.model('Notification', NotificationSchema);

        await Notification.updateMany(
            { recipient: req.user._id, $or: [{ isRead: false }, { read: false }] },
            { isRead: true, read: true, readAt: new Date() }
        );

        res.json({ success: true, message: 'All notifications marked as read' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;

