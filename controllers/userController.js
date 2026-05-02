import User from "../models/User.js";
import Video from "../models/Video.js";
import { hashPassword } from "../utils/hashPassword.js";
import { generateToken } from "../utils/generateToken.js";
import mongoose from "mongoose";
import Story from "../models/Story.js";
/**
 * @desc    Get current user profile
 * @route   GET /api/users/me
 * @access  Private
 */
export const getMyProfile = async (req, res, next) => {
  try {
    const userDoc = await User.findById(req.user._id).select(
      "-password -__v"
    );

    if (!userDoc) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = userDoc.toObject(); // 🔑 CONVERT to plain object

    const { _id, username, email, avatar, role, bio, coverImage, subscribersCount, createdAt } = user;

    res.status(200).json({ _id, username, email, avatar, role, bio, coverImage, subscribersCount, createdAt });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update user profile
 * @route   PUT /api/users/update
 * @access  Private
 */
export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) return res.status(404).json({ message: "User not found" });

    const { username, email, password, bio } = req.body;

    if (username) user.username = username;
    if (email) user.email = email;
    if (bio) user.bio = bio;
    if (password) user.password = await hashPassword(password);
    if (req.files && req.files.avatar && req.files.avatar[0]) {
      const avatarPath = req.files.avatar[0].path.replace(/\\/g, "/"); // Normalize slashes (Windows compatibility)
      const avatarUrl = `${req.protocol}://${req.get("host")}/${avatarPath}`;
      user.avatar = avatarUrl;
    }
    if (req.files && req.files.coverImage && req.files.coverImage[0]) {
      const coverPath = req.files.coverImage[0].path.replace(/\\/g, "/");
      const coverUrl = `${req.protocol}://${req.get("host")}/${coverPath}`;
      user.coverImage = coverUrl;
    }
    console.log("req.files", req.files);
    await user.save();
    res.status(200).json({ message: "Profile updated", user });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user channel by ID
 * @route   GET /api/users/:id
 * @access  Public
 */
export const getUserChannel = async (req, res, next) => {
  try {
    const userId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const user = await User.findById(userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    const videos = await Video.find({
      uploader: userId,
      visibility: "public",
    }).sort({ createdAt: -1 });

    res.status(200).json({ user, videos });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Subscribe to another user
 * @route   POST /api/users/:id/subscribe
 * @access  Private
 */
export const subscribeUser = async (req, res, next) => {
  try {
    const targetUserId = req.params.id;
    const currentUserId = req.user._id;

    if (currentUserId === targetUserId)
      return res
        .status(400)
        .json({ message: "You cannot subscribe to yourself" });

    const targetUser = await User.findById(targetUserId);
    const currentUser = await User.findById(currentUserId);

    if (!targetUser || !currentUser)
      return res.status(404).json({ message: "User not found" });

    if (currentUser.subscriptions.includes(targetUserId)) {
      return res.status(400).json({ message: "Already subscribed" });
    }

    currentUser.subscriptions.push(targetUserId);
    targetUser.subscribersCount += 1;

    await currentUser.save();
    await targetUser.save();

    res.status(200).json({ message: "Subscribed successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Unsubscribe a user
 * @route   DELETE /api/users/:id/unsubscribe
 * @access  Private
 */
export const unsubscribeUser = async (req, res, next) => {
  try {
    const targetUserId = req.params.id;
    const currentUserId = req.user._id;

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);

    if (!targetUser || !currentUser)
      return res.status(404).json({ message: "User not found" });

    const index = currentUser.subscriptions.indexOf(targetUserId);
    if (index === -1) {
      return res.status(400).json({ message: "Not subscribed" });
    }

    currentUser.subscriptions.splice(index, 1);
    targetUser.subscribersCount = Math.max(0, targetUser.subscribersCount - 1);

    await currentUser.save();
    await targetUser.save();

    res.status(200).json({ message: "Unsubscribed successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user's liked videos
 * @route   GET /api/users/liked
 * @access  Private
 */
export const getLikedVideos = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.user._id).populate({
      path: "likedVideos",
      populate: {
        path: "uploader",
        select: "username avatar subscribersCount",
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const likedVideos = user.likedVideos.slice(skip, skip + parseInt(limit));
    const total = user.likedVideos.length;

    res.status(200).json({
      videos: likedVideos,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalVideos: total,
        hasNextPage: skip + likedVideos.length < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user's watch history
 * @route   GET /api/users/history
 * @access  Private
 */
export const getWatchHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.user._id).populate({
      path: "history.video",
      populate: {
        path: "uploader",
        select: "username avatar subscribersCount",
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Sort history by watchedAt (most recent first)
    const sortedHistory = user.history.sort(
      (a, b) => new Date(b.watchedAt) - new Date(a.watchedAt)
    );
    // Filter out deleted videos
    const filteredHistory = sortedHistory.filter((entry) => !entry.video?.isDeleted);
    const historyVideos = filteredHistory.slice(skip, skip + parseInt(limit));
    const total = filteredHistory.length;

    res.status(200).json({
      history: historyVideos,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalVideos: total,
        hasNextPage: skip + historyVideos.length < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add video to watch history
 * @route   POST /api/users/history
 * @access  Private
 */
export const addToHistory = async (req, res, next) => {
  try {
    const { videoId } = req.body;

    if (!videoId) {
      return res.status(400).json({ message: "Video ID is required" });
    }

    const video = await Video.findById(videoId);
    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Remove existing entry if exists
    user.history = user.history.filter(
      (item) => item.video.toString() !== videoId
    );

    // Add to beginning of history
    user.history.unshift({
      video: videoId,
      watchedAt: new Date(),
    });

    // Keep only last 100 videos in history
    if (user.history.length > 100) {
      user.history = user.history.slice(0, 100);
    }

    await user.save();

    res.status(200).json({ message: "Added to history successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear watch history
 * @route   DELETE /api/users/history
 * @access  Private
 */
export const clearHistory = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.history = [];
    await user.save();

    res.status(200).json({ message: "History cleared successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Remove video from history
 * @route   DELETE /api/users/history/:videoId
 * @access  Private
 */
export const removeFromHistory = async (req, res, next) => {
  try {
    const { videoId } = req.params;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.history = user.history.filter(
      (item) => item.video.toString() !== videoId
    );
    await user.save();

    res.status(200).json({ message: "Removed from history successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete user account
 * @route   DELETE /api/users/delete
 * @access  Private
 */
export const deleteAccount = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await User.findByIdAndDelete(req.user._id);
    res.status(200).json({ message: "Account deleted successfully" });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all content (videos and stories) uploaded by a user
 * @route   GET /api/users/:id/content
 * @access  Public
 */
export const getUserContent = async (req, res, next) => {
  try {
    const userId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    // Fetch the user (omit password)
    const user = await User.findById(userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    // Get all public videos uploaded by the user
    const videos = await Video.find({ uploader: userId })
      .sort({ createdAt: -1 })
      .lean();

    // Get all stories uploaded by the user
    const stories = await Story.find({ owner: userId })
      .sort({ createdAt: -1 })
      .lean();

    // Combine both and return
    res.status(200).json({
      user,
      videos,
      stories,
      stats: {
        totalVideos: videos.length,
        totalStories: stories.length,
        totalUploads: videos.length + stories.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getMyProfile,
  updateProfile,
  getUserChannel,
  subscribeUser,
  unsubscribeUser,
  getLikedVideos,
  getWatchHistory,
  addToHistory,
  clearHistory,
  removeFromHistory,
  deleteAccount,
  getUserContent,
};
