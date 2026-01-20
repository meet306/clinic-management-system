const Notification = require('../models/Notification');
const Patient = require('../models/Patient');

// @desc    Get all notifications for the authenticated patient
// @route   GET /api/notifications
const getNotifications = async (req, res) => {
    try {
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) return res.status(404).json({ message: 'Patient not found' });

        const notifications = await Notification.find({ recipient: patient._id })
            .sort({ createdAt: -1 })
            .limit(20); // Limit to last 20
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Mark a notification as read
// @route   PUT /api/notifications/:id/read
const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);
        if (!notification) return res.status(404).json({ message: 'Notification not found' });

        notification.read = true;
        await notification.save();
        res.json(notification);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Mark all as read
// @route   PUT /api/notifications/read-all
const markAllAsRead = async (req, res) => {
    try {
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) return res.status(404).json({ message: 'Patient not found' });

        await Notification.updateMany(
            { recipient: patient._id, read: false },
            { $set: { read: true } }
        );
        res.json({ message: 'All notifications marked as read' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Internal Helper to create notification
const createNotification = async (recipientId, title, message, type = 'info') => {
    try {
        await Notification.create({ recipient: recipientId, title, message, type });
    } catch (err) {
        console.error('Failed to create notification:', err);
    }
};

module.exports = {
    getNotifications,
    markAsRead,
    markAllAsRead,
    createNotification
};
