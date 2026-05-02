import User from "../models/User.js";
import Video from "../models/Video.js";
import Comment from "../models/Comment.js";
import Like from "../models/Like.js";
import Subscription from "../models/Subscription.js";
import Notification from "../models/Notification.js";

// Middleware helpers (for auth & role)
import { verifyToken, verifyAdmin } from "../middlewares/authMiddleware.js";
import asyncHandler from 'express-async-handler';
// GET all users (with optional role filter)
export const getAllUsers = async (req, res, next) => {
  try {
    const role = req.query.role;
    const filter = role ? { role } : {};
    const users = await User.find(filter).select("-password");
    res.json(users);
  } catch (err) {
    next(err);
  }
};

// GET all videos (admin moderation)
export const getAllVideos = asyncHandler(async (req, res) => {
  const videos = await Video.find().populate("uploader", "username email");
  res.json(videos);
});

// DELETE user (soft delete or block)
export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findByIdAndUpdate(
    id,
    { isBlocked: true },
    { new: true }
  );

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.json({ message: "User blocked successfully", user });
});

// DELETE video (content moderation)
export const deleteVideo = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const video = await Video.findById(id);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }

  await Comment.deleteMany({ videoId: video._id });
  await Like.deleteMany({ targetId: video._id });
  await video.remove();

  res.json({ message: "Video and associated content deleted" });
});

// DELETE comment
export const deleteComment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const comment = await Comment.findById(id);
  if (!comment) {
    res.status(404);
    throw new Error("Comment not found");
  }

  await Like.deleteMany({ targetId: comment._id });
  await comment.remove();

  res.json({ message: "Comment deleted successfully" });
});

// Promote user to admin
export const promoteToAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await User.findByIdAndUpdate(
    id,
    { role: "admin" },
    { new: true }
  );
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.json({ message: "User promoted to admin", user });
});

// Get platform stats
export const getPlatformStats = asyncHandler(async (req, res) => {
  const [userCount, videoCount, commentCount] = await Promise.all([
    User.countDocuments(),
    Video.countDocuments(),
    Comment.countDocuments(),
  ]);

  res.json({
    users: userCount,
    videos: videoCount,
    comments: commentCount,
  });
});
