// controllers/channelController.js

import Channel from "../models/Channel.js";
import User from "../models/User.js";

// @desc    Create a new channel
// @route   POST /api/channels
// @access  Private
export const createChannel = async (req, res) => {
  try {
    const { name, description } = req.body;

    // Extract file paths and convert to public URLs
    const banner = req.files?.banner
      ? `${req.protocol}://${req.get("host")}/uploads/channel/${req.files.banner[0].filename}`
      : null;

    const profileImage = req.files?.profileImage
      ? `${req.protocol}://${req.get("host")}/uploads/channel/${req.files.profileImage[0].filename}`
      : null;

    // 1. Prevent multiple channels per user
    const existingUserChannel = await Channel.findOne({ user: req.user._id });
    if (existingUserChannel) {
      return res.status(400).json({ message: "User already owns a channel" });
    }

    // 2. Check if channel name already exists
    const existingChannel = await Channel.findOne({ name });
    if (existingChannel) {
      return res.status(400).json({ message: "Channel name already exists" });
    }

    // 3. Create channel
    const channel = await Channel.create({
      user: req.user._id,
      name,
      description,
      banner,
      profileImage,
    });

    // 3. Update user role if not admin
    const user = await User.findById(req.user._id);
    if (user && user.role !== "admin" && user.role !== "creator") {
      user.role = "creator";
      await user.save();
    }

    res.status(201).json(channel);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to create channel", error: err.message });
  }
};

// @desc    Get all channels
// @route   GET /api/channels
// @access  Public
export const getAllChannels = async (req, res) => {
  try {
    const channels = await Channel.find().populate("user", "username email");
    res.status(200).json(channels);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch channels", error: err.message });
  }
};

// @desc    Get single channel by ID
// @route   GET /api/channels/:id
// @access  Public
export const getChannelById = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id).populate(
      "user",
      "username email"
    );

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    res.status(200).json(channel);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch channel", error: err.message });
  }
};

// @desc    Update channel by ID
// @route   PUT /api/channels/:id
// @access  Private (only channel owner)
export const updateChannel = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id);

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    // Check if current user is the owner
    if (channel.user.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ message: "Not authorized to update this channel" });
    }

    const { name, description, banner, profileImage } = req.body;

    if (name) channel.name = name;
    if (description) channel.description = description;
    if (banner) channel.banner = banner;
    if (profileImage) channel.profileImage = profileImage;

    const updated = await channel.save();
    res.status(200).json(updated);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to update channel", error: err.message });
  }
};

// @desc    Delete channel by ID
// @route   DELETE /api/channels/:id
// @access  Private (only owner)
export const deleteChannel = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id);

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    if (channel.user.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete this channel" });
    }

    await channel.remove();
    res.status(200).json({ message: "Channel deleted successfully" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to delete channel", error: err.message });
  }
};

// @desc    Subscribe to a channel
// @route   PUT /api/channels/:id/subscribe
// @access  Private
export const subscribeChannel = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id);

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    const alreadySubscribed = channel.subscribers.includes(req.user._id);
    if (alreadySubscribed) {
      return res
        .status(400)
        .json({ message: "You are already subscribed to this channel" });
    }

    channel.subscribers.push(req.user._id);
    await channel.save();

    res.status(200).json({ message: "Subscribed successfully" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Subscription failed", error: err.message });
  }
};

// @desc    Unsubscribe from a channel
// @route   PUT /api/channels/:id/unsubscribe
// @access  Private
export const unsubscribeChannel = async (req, res) => {
  try {
    const channel = await Channel.findById(req.params.id);

    if (!channel) {
      return res.status(404).json({ message: "Channel not found" });
    }

    channel.subscribers = channel.subscribers.filter(
      (subId) => subId.toString() !== req.user._id.toString()
    );
    await channel.save();

    res.status(200).json({ message: "Unsubscribed successfully" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Unsubscription failed", error: err.message });
  }
};
