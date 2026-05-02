import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import asyncHandler from 'express-async-handler';

// @desc    Subscribe to a user
// @route   POST /api/subscriptions/:userId
// @access  Private
export const subscribeToUser = asyncHandler(async (req, res) => {
  const subscribedToId = req.params.userId;

  if (req.user._id.toString() === subscribedToId) {
    res.status(400);
    throw new Error('You cannot subscribe to yourself');
  }

  const existing = await Subscription.findOne({
    subscriber: req.user._id,
    subscribedTo: subscribedToId,
  });

  if (existing) {
    res.status(400);
    throw new Error('Already subscribed to this user');
  }

  const newSub = await Subscription.create({
    subscriber: req.user._id,
    subscribedTo: subscribedToId,
  });

  res.status(201).json(newSub);
});

// @desc    Get all subscriptions for a user (users they are subscribed to)
// @route   GET /api/subscriptions
// @access  Private
export const getMySubscriptions = asyncHandler(async (req, res) => {
  const subscriptions = await Subscription.find({ subscriber: req.user._id })
    .populate({
      path: 'subscribedTo',
      select: 'username avatar channel',
      populate: {
        path: 'channel',
        select: 'name profileImage description subscribersCount',
      },
    })
    .sort({ createdAt: -1 });

  // Format the response to include channel information
  const formattedSubscriptions = subscriptions.map((sub) => ({
    _id: sub._id,
    subscribedTo: sub.subscribedTo,
    channel: sub.subscribedTo.channel,
    createdAt: sub.createdAt,
  }));

  res.status(200).json({ subscriptions: formattedSubscriptions });
});

// @desc    Get all subscribers of a user (followers)
// @route   GET /api/subscriptions/subscribers/:userId
// @access  Public
export const getSubscribers = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const subscribers = await Subscription.find({ subscribedTo: userId })
    .populate('subscriber', 'username avatar')
    .sort({ createdAt: -1 });

  res.status(200).json(subscribers);
});

// @desc    Unsubscribe from a user
// @route   DELETE /api/subscriptions/:userId
// @access  Private
export const unsubscribeFromUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const subscription = await Subscription.findOneAndDelete({
    subscriber: req.user._id,
    subscribedTo: userId,
  });

  if (!subscription) {
    res.status(404);
    throw new Error('Subscription not found');
  }

  res.status(200).json({ message: 'Unsubscribed successfully' });
});

// @desc    Toggle notifications for a subscription
// @route   PUT /api/subscriptions/:userId/notifications
// @access  Private
export const toggleNotifications = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { enabled } = req.body;

  const subscription = await Subscription.findOne({
    subscriber: req.user._id,
    subscribedTo: userId,
  });

  if (!subscription) {
    res.status(404);
    throw new Error('Subscription not found');
  }

  subscription.notificationsEnabled = enabled;
  await subscription.save();

  res.status(200).json({
    message: `Notifications ${enabled ? 'enabled' : 'disabled'} successfully`,
  });
});
