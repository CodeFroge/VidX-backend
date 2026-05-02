// controllers/likeController.js
import Like from "../models/Like.js";
import Video from "../models/Video.js";
import Comment from "../models/Comment.js";
import Story from "../models/Story.js";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  NotFoundError,
  BadRequestError,
} from "../middlewares/errorMiddleware.js";

const VALID_TARGET_TYPES = {
  Video,
  Comment,
  Story,
};

const includesId = (arr = [], id) =>
  arr.some((item) => item.toString() === id.toString());

const withoutId = (arr = [], id) =>
  arr.filter((item) => item.toString() !== id.toString());

const syncTargetArrays = ({ target, type, userId, mode }) => {
  if (!target || !Array.isArray(target.likes)) return;

  const hasDislikes = Array.isArray(target.dislikes);

  if (mode === "remove") {
    if (type === "like") {
      target.likes = withoutId(target.likes, userId);
    }
    if (type === "dislike" && hasDislikes) {
      target.dislikes = withoutId(target.dislikes, userId);
    }
    return;
  }

  if (type === "like") {
    if (!includesId(target.likes, userId)) {
      target.likes.push(userId);
    }
    if (hasDislikes) {
      target.dislikes = withoutId(target.dislikes, userId);
    }
    return;
  }

  if (type === "dislike" && hasDislikes) {
    if (!includesId(target.dislikes, userId)) {
      target.dislikes.push(userId);
    }
    target.likes = withoutId(target.likes, userId);
  }

  if (type === "dislike" && !hasDislikes) {
    target.likes = withoutId(target.likes, userId);
  }
};

const syncUserLikedVideos = async ({ targetType, targetId, userId, type, mode }) => {
  if (targetType !== "Video") return;

  const user = await User.findById(userId).select("likedVideos");
  if (!user) return;

  const hasVideo = includesId(user.likedVideos, targetId);

  if (mode === "set" && type === "like" && !hasVideo) {
    user.likedVideos.push(targetId);
  }

  if ((mode === "remove" && type === "like") || (mode === "set" && type === "dislike")) {
    user.likedVideos = withoutId(user.likedVideos, targetId);
  }

  await user.save();
};

// @desc Like or dislike a video, comment, or story
// @route POST /api/likes
// @access Private
export const toggleLikeDislike = asyncHandler(async (req, res) => {
  const { targetType, targetId, type } = req.body;
  const userId = req.user._id;

  if (!["like", "dislike"].includes(type)) {
    throw new BadRequestError("Invalid type");
  }

  const TargetModel = VALID_TARGET_TYPES[targetType];
  if (!TargetModel) {
    throw new BadRequestError("Invalid target type");
  }

  const target = await TargetModel.findById(targetId);
  if (!target) {
    throw new NotFoundError(`${targetType} not found`);
  }

  const existing = await Like.findOne({ user: userId, targetType, targetId });
  let action = "added";

  if (existing) {
    if (existing.type === type) {
      await existing.deleteOne();
      action = "removed";
      syncTargetArrays({ target, type, userId, mode: "remove" });
      await target.save();
      await syncUserLikedVideos({
        targetType,
        targetId,
        userId,
        type,
        mode: "remove",
      });
    } else {
      existing.type = type;
      await existing.save();
      action = "updated";
      syncTargetArrays({ target, type, userId, mode: "set" });
      await target.save();
      await syncUserLikedVideos({
        targetType,
        targetId,
        userId,
        type,
        mode: "set",
      });
    }
  } else {
    await Like.create({ user: userId, targetType, targetId, type });
    syncTargetArrays({ target, type, userId, mode: "set" });
    await target.save();
    await syncUserLikedVideos({
      targetType,
      targetId,
      userId,
      type,
      mode: "set",
    });
  }

  const [likes, dislikes] = await Promise.all([
    Like.countDocuments({ targetType, targetId, type: "like" }),
    Like.countDocuments({ targetType, targetId, type: "dislike" }),
  ]);

  const latest = await Like.findOne({ user: userId, targetType, targetId });

  res.status(200).json({
    message:
      action === "removed"
        ? `${type} removed`
        : action === "updated"
          ? `Updated to ${type}`
          : `${type} added`,
    likes,
    dislikes,
    userAction: latest?.type || null,
  });
});

// @desc Get total likes/dislikes
// @route GET /api/likes/:targetType/:targetId
// @access Public
export const getLikesDislikesCount = asyncHandler(async (req, res) => {
  const { targetType, targetId } = req.params;

  if (!Object.keys(VALID_TARGET_TYPES).includes(targetType)) {
    throw new BadRequestError("Invalid target type");
  }

  const [likes, dislikes] = await Promise.all([
    Like.countDocuments({ targetType, targetId, type: "like" }),
    Like.countDocuments({ targetType, targetId, type: "dislike" }),
  ]);

  res.status(200).json({ likes, dislikes });
});

// @desc Get user's like/dislike on a specific item
// @route GET /api/likes/:targetType/:targetId/user
// @access Private
export const getUserLikeStatus = asyncHandler(async (req, res) => {
  const { targetType, targetId } = req.params;
  const userId = req.user._id;

  if (!Object.keys(VALID_TARGET_TYPES).includes(targetType)) {
    throw new BadRequestError("Invalid target type");
  }

  const record = await Like.findOne({ user: userId, targetType, targetId });

  res.status(200).json({
    type: record?.type || null,
  });
});
