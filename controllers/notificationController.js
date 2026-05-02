import Notification from '../models/Notification.js';
import asyncHandler from '../utils/asyncHandler.js';

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
export const getUserNotifications = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, unreadOnly = false } = req.query;
    const skip = (page - 1) * limit;

    let query = {
        recipient: req.user._id,
        isDeleted: false
    };

    if (unreadOnly === 'true') {
        query.isRead = false;
    }

    const notifications = await Notification.find(query)
        .populate('sender', 'username avatar')
        .populate('video', 'title thumbnailUrl')
        .populate('comment', 'content')
        .populate('playlist', 'title')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

    const total = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({
        recipient: req.user._id,
        isRead: false,
        isDeleted: false
    });

    res.status(200).json({
        notifications,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalNotifications: total,
            hasNextPage: skip + notifications.length < total,
            hasPrevPage: page > 1
        },
        unreadCount
    });
});

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markAsRead = asyncHandler(async (req, res) => {
    const notification = await Notification.findOne({
        _id: req.params.id,
        recipient: req.user._id
    });

    if (!notification) {
        res.status(404);
        throw new Error('Notification not found');
    }

    notification.isRead = true;
    await notification.save();

    res.status(200).json({ message: 'Notification marked as read' });
});

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
export const markAllAsRead = asyncHandler(async (req, res) => {
    await Notification.updateMany(
        { recipient: req.user._id, isRead: false },
        { isRead: true }
    );

    res.status(200).json({ message: 'All notifications marked as read' });
});

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
export const deleteNotification = asyncHandler(async (req, res) => {
    const notification = await Notification.findOne({
        _id: req.params.id,
        recipient: req.user._id
    });

    if (!notification) {
        res.status(404);
        throw new Error('Notification not found');
    }

    notification.isDeleted = true;
    await notification.save();

    res.status(200).json({ message: 'Notification deleted' });
});

// @desc    Get unread count
// @route   GET /api/notifications/unread-count
// @access  Private
export const getUnreadCount = asyncHandler(async (req, res) => {
    const count = await Notification.countDocuments({
        recipient: req.user._id,
        isRead: false,
        isDeleted: false
    });

    res.status(200).json({ unreadCount: count });
});

// Helper function to create notifications (used by other controllers)
export const createNotification = async (data) => {
    try {
        const notification = new Notification(data);
        await notification.save();
        return notification;
    } catch (error) {
        console.error('Error creating notification:', error);
        return null;
    }
};

// Helper function to create like notification
export const createLikeNotification = async (recipientId, senderId, videoId, videoTitle) => {
    return createNotification({
        recipient: recipientId,
        sender: senderId,
        type: 'like',
        video: videoId,
        message: `Someone liked your video "${videoTitle}"`
    });
};

// Helper function to create comment notification
export const createCommentNotification = async (recipientId, senderId, videoId, videoTitle) => {
    return createNotification({
        recipient: recipientId,
        sender: senderId,
        type: 'comment',
        video: videoId,
        message: `Someone commented on your video "${videoTitle}"`
    });
};

// Helper function to create subscription notification
export const createSubscriptionNotification = async (recipientId, senderId, senderName) => {
    return createNotification({
        recipient: recipientId,
        sender: senderId,
        type: 'newSubscriber',
        message: `${senderName} subscribed to your channel`
    });
};

// Helper function to create upload notification
export const createUploadNotification = async (recipientId, senderId, videoId, videoTitle) => {
    return createNotification({
        recipient: recipientId,
        sender: senderId,
        type: 'video_upload',
        video: videoId,
        message: `${senderId.username} uploaded a new video "${videoTitle}"`
    });
};

export default {
    getUserNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    getUnreadCount,
    createNotification,
    createLikeNotification,
    createCommentNotification,
    createSubscriptionNotification,
    createUploadNotification
}; 