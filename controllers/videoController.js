import Video from "../models/Video.js";
import User from "../models/User.js";
import Channel from "../models/Channel.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createLikeNotification,
  createCommentNotification,
} from "./notificationController.js";
import axios from "axios";
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import ffprobePath from "ffprobe-static";
import fs from "fs";
import path from "path";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const SERVER_URL = process.env.SERVER_URL || "http://192.168.1.5:7841";

if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath);
}
if (ffprobePath?.path) {
  ffmpeg.setFfprobePath(ffprobePath.path);
}

const generateThumbnailFromVideo = (videoAbsolutePath) =>
  new Promise((resolve, reject) => {
    const thumbnailDir = path.resolve("uploads", "thumbnails");
    if (!fs.existsSync(thumbnailDir)) {
      fs.mkdirSync(thumbnailDir, { recursive: true });
    }

    const fileName = `thumbnail-${Date.now()}.jpg`;

    ffmpeg(videoAbsolutePath)
      .on("end", () => resolve(path.join("uploads", "thumbnails", fileName)))
      .on("error", (error) => reject(error))
      .screenshots({
        count: 1,
        folder: thumbnailDir,
        filename: fileName,
        timemarks: ["10%"],
        size: "1280x720",
      });
  });

// @desc    Upload a new video
// @route   POST /api/videos
// @access  Private
export const uploadVideo = asyncHandler(async (req, res) => {
  const { title, description, tags, category, visibility, isStory, duration, isPremium } =
    req.body;
  console.log("REQ FILES:", req.files);

  if (!req.files || !req.files.video) {
    res.status(400);
    throw new Error("Video file is required");
  }

  // Ensure the uploader has an associated channel (required by the Video schema)
  let channelId = req.user?.channel;

  if (!channelId) {
    const existingChannel = await Channel.findOne({ user: req.user._id });
    if (existingChannel) {
      channelId = existingChannel._id;
      // keep user document in sync
      await User.findByIdAndUpdate(req.user._id, { channel: channelId });
    }
  }

  // Auto-create a channel when one doesn't exist yet (YouTube style)
  if (!channelId) {
    const defaultName = `${(req.user?.username || "channel")
      .toString()
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase()}-${Date.now()}`;

    const createdChannel = await Channel.create({
      user: req.user._id,
      name: defaultName,
      description: "",
      banner: "",
      profileImage: "",
    });

    channelId = createdChannel._id;

    // Sync user record and promote to creator if needed
    const updatedUser = {
      channel: channelId,
    };
    if (req.user.role !== "admin" && req.user.role !== "creator") {
      updatedUser.role = "creator";
    }

    await User.findByIdAndUpdate(req.user._id, updatedUser);
  }

  // Extract uploaded files
  const videoPath = req.files.video[0].path.replace(/\\/g, "/");
  let thumbnailPath = req.files.thumbnail?.[0]?.path?.replace(/\\/g, "/");

  if (!videoPath) {
    res.status(400);
    throw new Error("No video file uploaded.");
  }

  if (!thumbnailPath) {
    try {
      const generatedPath = await generateThumbnailFromVideo(
        path.resolve(req.files.video[0].path)
      );
      thumbnailPath = generatedPath.replace(/\\/g, "/");
    } catch (error) {
      res.status(500);
      throw new Error(`Failed to auto-generate thumbnail: ${error.message}`);
    }
  }

  const videoUrl = `${req.protocol}://${req.get("host")}/${videoPath}`;
  const thumbnailUrl = `${req.protocol}://${req.get("host")}/${thumbnailPath}`;

  const newVideo = new Video({
    uploader: req.user._id,
    channel: channelId,
    title,
    description,
    tags: tags ? tags.split(",").map((tag) => tag.trim()) : [],
    category: category || "Other",
    visibility: visibility || "public",
    isStory: isStory === "true",
    videoUrl,
    thumbnailUrl,
    duration: duration || "0:00",
    isPremium: isPremium === "true" || isPremium === true,
  });

  const savedVideo = await newVideo.save();
  res.status(201).json({
    message: "Video uploaded successfully",
    video: savedVideo,
  });
});

// @desc    Get all videos with pagination and filters
// @route   GET /api/videos
// @access  Public
export const getAllVideos = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    category,
    search,
    visibility = "public",
  } = req.query;
  const skip = (page - 1) * limit;

  let query = {};

  // For public endpoint, always filter by public visibility
  // even if they request "all", show only public videos for unauthenticated users
  if (visibility !== "all") {
    query.visibility = visibility;
  } else {
    // If "all" is requested but this is the public endpoint, filter to public only
    query.visibility = "public";
  }

  // Ensure we're only getting public videos for this endpoint
  // (visibility should be "public" or not set, which defaults to "public")
  if (!query.visibility) {
    query.visibility = "public";
  }

  if (category && category !== "All") {
    query.category = category;
  }

  if (search) {
    query.$or = [
      { title: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
      { tags: { $in: [new RegExp(search, "i")] } },
    ];
  }

  console.log("📹 Fetching videos with query:", query); // Debug log
  // Exclude deleted videos
  query.isDeleted = false;
  // Exclude deleted videos
  query.isDeleted = false;

  const videos = await Video.find(query)
    .populate("uploader", "username avatar subscribersCount")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Video.countDocuments(query);

  console.log(`✅ Found ${videos.length} videos for public endpoint`); // Debug log

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Get single video by ID
// @route   GET /api/videos/:id
// @access  Public
export const getVideoById = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id)
    .populate("uploader", "username avatar subscribersCount bio")
    .populate({
      path: "comments",
      populate: {
        path: "author",
        select: "username avatar",
      },
    });

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  // Check if video is deleted and user is not the owner
  if (video.isDeleted && (!req.user || video.uploader.toString() !== req.user._id.toString())) {
    res.status(404);
    throw new Error("Video not found.");
  }

  // Increment views
  video.views += 1;
  await video.save();

  // Add to user's watch history if authenticated
  if (req.user) {
    try {
      const user = await User.findById(req.user._id);
      if (user) {
        // Remove existing entry if exists
        user.history = user.history.filter(
          (item) => item.video.toString() !== video._id.toString()
        );

        // Add to beginning of history
        user.history.unshift({
          video: video._id,
          watchedAt: new Date(),
        });

        // Keep only last 100 videos in history
        if (user.history.length > 100) {
          user.history = user.history.slice(0, 100);
        }

        await user.save();
      }
    } catch (error) {
      console.error("Error adding to history:", error);
    }
  }

  res.status(200).json(video);
});

// @desc    Update video
// @route   PUT /api/videos/:id
// @access  Private (owner only)
export const updateVideo = asyncHandler(async (req, res) => {
  const { title, description, tags, category, visibility } = req.body;

  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  if (video.uploader.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to update this video.");
  }

  if (title) video.title = title;
  if (description !== undefined) video.description = description;
  if (tags) video.tags = tags.split(",").map((tag) => tag.trim());
  if (category) video.category = category;
  if (visibility) video.visibility = visibility;
  if (req.file) {
    const thumbnailPath = req.file.path.replace(/\\/g, "/");
    video.thumbnailUrl = `${req.protocol}://${req.get("host")}/${thumbnailPath}`;
  }

  const updatedVideo = await video.save();
  const populatedVideo = await Video.findById(updatedVideo._id).populate(
    "uploader",
    "username avatar"
  );

  res.status(200).json(populatedVideo);
});

// @desc    Delete video
// @route   DELETE /api/videos/:id
// @access  Private (owner only)
export const deleteVideo = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  if (video.uploader.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to delete this video.");
  }

  // Perform soft delete
  video.isDeleted = true;
  video.deletedAt = new Date();
  await video.save();

  res.status(200).json({ message: "Video deleted successfully." });
});

// @desc    Get user's uploaded videos
// @route   GET /api/videos/my-uploads
// @access  Private
export const getMyVideos = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const videos = await Video.find({ uploader: req.user._id, isDeleted: false })
    .populate("uploader", "username avatar")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const totalVideos = await Video.countDocuments({ uploader: req.user._id, isDeleted: false });

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalVideos / limit),
      totalVideos: totalVideos,
      hasNextPage: skip + videos.length < totalVideos,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Like a video
// @route   POST /api/videos/:id/like
// @access  Private
export const likeVideo = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  const likeIndex = video.likes.indexOf(req.user._id);
  const dislikeIndex = video.dislikes.indexOf(req.user._id);

  if (likeIndex > -1) {
    // Unlike
    video.likes.splice(likeIndex, 1);
  } else {
    // Like
    video.likes.push(req.user._id);
    // Remove from dislikes if exists
    if (dislikeIndex > -1) {
      video.dislikes.splice(dislikeIndex, 1);
    }

    // Create notification for video owner (if not liking own video)
    if (video.uploader.toString() !== req.user._id.toString()) {
      try {
        await createLikeNotification(
          video.uploader,
          req.user._id,
          video._id,
          video.title
        );
      } catch (error) {
        console.error("Error creating like notification:", error);
      }
    }
  }

  await video.save();

  res.status(200).json({
    message: likeIndex > -1 ? "Video unliked" : "Video liked",
    likesCount: video.likes.length,
    dislikesCount: video.dislikes.length,
  });
});

// @desc    Dislike a video
// @route   POST /api/videos/:id/dislike
// @access  Private
export const dislikeVideo = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  const dislikeIndex = video.dislikes.indexOf(req.user._id);
  const likeIndex = video.likes.indexOf(req.user._id);

  if (dislikeIndex > -1) {
    // Remove dislike
    video.dislikes.splice(dislikeIndex, 1);
  } else {
    // Add dislike
    video.dislikes.push(req.user._id);
    // Remove from likes if exists
    if (likeIndex > -1) {
      video.likes.splice(likeIndex, 1);
    }
  }

  await video.save();

  res.status(200).json({
    message: dislikeIndex > -1 ? "Video undisliked" : "Video disliked",
    likesCount: video.likes.length,
    dislikesCount: video.dislikes.length,
  });
});

// @desc    Get trending videos (YouTube-style scoring)
// @route   GET /api/videos/trending
// @access  Public
export const getTrendingVideos = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  // Allow tuning via query params (for experimentation) or env vars.
  // Example: /api/videos/trending?wViews=1&wLikes=15&wDislikes=10&wAge=2&wRecency=10
  const parseWeight = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const weights = {
    views: parseWeight(req.query.wViews, Number(process.env.TRENDING_WEIGHT_VIEWS) || 1),
    likes: parseWeight(req.query.wLikes, Number(process.env.TRENDING_WEIGHT_LIKES) || 10),
    dislikes: parseWeight(req.query.wDislikes, Number(process.env.TRENDING_WEIGHT_DISLIKES) || 7),
    age: parseWeight(req.query.wAge, Number(process.env.TRENDING_WEIGHT_AGE) || 1.5),
    recency: parseWeight(req.query.wRecency, Number(process.env.TRENDING_WEIGHT_RECENCY) || 10),
  };

  const now = Date.now();

  const videos = await Video.find({ visibility: "public" })
    .populate("uploader", "username avatar subscribersCount")
    .lean();

  const scored = videos
    .map((video) => {
      const ageHours = Math.max(
        0,
        (now - new Date(video.createdAt).getTime()) / (1000 * 60 * 60)
      );
      const likesCount = (video.likes || []).length;
      const dislikesCount = (video.dislikes || []).length;

      // Recency bonus: give a higher score to videos uploaded within the last 48 hours
      const recencyBonus = Math.max(0, 48 - ageHours) * weights.recency;

      const score =
        video.views * weights.views +
        likesCount * weights.likes -
        dislikesCount * weights.dislikes -
        ageHours * weights.age +
        recencyBonus;

      return { ...video, score };
    })
    .sort((a, b) => b.score - a.score);

  const paged = scored.slice(skip, skip + parseInt(limit));

  const total = scored.length;

  res.status(200).json({
    weights,
    videos: paged,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + paged.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Get videos from channels the user is subscribed to (subscription feed)
// @route   GET /api/videos/subscriptions
// @access  Private
export const getSubscriptionFeed = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const user = await User.findById(req.user._id).select("subscriptions");
  const subscriptions = user?.subscriptions || [];

  const query = {
    visibility: "public",
    uploader: { $in: subscriptions },
    isDeleted: false,
  };

  const videos = await Video.find(query)
    .populate("uploader", "username avatar subscribersCount")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Video.countDocuments(query);

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Get recommended videos based on watch history + tags
// @route   GET /api/videos/recommended
// @access  Private
export const getRecommendedVideos = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const user = await User.findById(req.user._id).select("history");
  const historyVideoIds = (user?.history || []).map((entry) => entry.video);

  // Collect popular tags from watch history
  const watchedVideos = await Video.find({ _id: { $in: historyVideoIds }, isDeleted: false }).select(
    "tags"
  );
  const tagFrequency = {};
  watchedVideos.forEach((video) => {
    (video.tags || []).forEach((tag) => {
      tagFrequency[tag] = (tagFrequency[tag] || 0) + 1;
    });
  });

  const topTags = Object.entries(tagFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag);

  const query = {
    visibility: "public",
    _id: { $nin: historyVideoIds },
    tags: { $in: topTags },
    isDeleted: false,
  };

  const videos = await Video.find(query)
    .populate("uploader", "username avatar subscribersCount")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Video.countDocuments(query);

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Get continue-watching list based on watch history
// @route   GET /api/videos/continue
// @access  Private
export const getContinueWatching = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const user = await User.findById(req.user._id).populate({
    path: "history.video",
    populate: { path: "uploader", select: "username avatar subscribersCount" },
  });

  const history = (user?.history || [])
    .sort((a, b) => b.watchedAt - a.watchedAt)
    .slice(skip, skip + parseInt(limit));

  const videos = history.map((entry) => ({
    ...entry.video.toObject(),
    lastWatchedAt: entry.watchedAt,
  }));

  const total = (user?.history || []).length;

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Get videos by category
// @route   GET /api/videos/category/:category
// @access  Public
export const getVideosByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const videos = await Video.find({
    category,
    visibility: "public",
    isDeleted: false,
  })
    .populate("uploader", "username avatar subscribersCount")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Video.countDocuments({
    category,
    visibility: "public",
    isDeleted: false,
  });

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Search videos
// @route   GET /api/videos/search
// @access  Public
export const searchVideos = asyncHandler(async (req, res) => {
  const { q: query, page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  if (!query) {
    res.status(400);
    throw new Error("Search query is required.");
  }

  const searchQuery = {
    visibility: "public",
    isDeleted: false,
    $or: [
      { title: { $regex: query, $options: "i" } },
      { description: { $regex: query, $options: "i" } },
      { tags: { $in: [new RegExp(query, "i")] } },
    ],
  };

  const videos = await Video.find(searchQuery)
    .populate("uploader", "username avatar subscribersCount")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Video.countDocuments(searchQuery);

  res.status(200).json({
    videos,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalVideos: total,
      hasNextPage: skip + videos.length < total,
      hasPrevPage: page > 1,
    },
  });
});

// @desc    Increment video views
// @route   POST /api/videos/:id/views
// @access  Public
export const incrementViews = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  video.views += 1;
  await video.save();

  res.status(200).json({ views: video.views });
});

// @desc    Increment video share count
// @route   POST /api/videos/:id/share
// @access  Public
export const incrementShares = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);

  if (!video) {
    res.status(404);
    throw new Error("Video not found.");
  }

  video.shareCount = (video.shareCount || 0) + 1;
  await video.save();

  res.status(200).json({ shareCount: video.shareCount });
});

// @desc    Admin: Get all videos (including private/expired)
// @route   GET /api/videos/all
// @access  Admin
export const getAdminOnlyAllVideos = asyncHandler(async (req, res) => {
  const videos = await Video.find()
    .populate("uploader", "username avatar")
    .sort({ createdAt: -1 });

  res.status(200).json(videos);
});

export const getVideos = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const videos = await Video.find({
    $or: [{ visibility: "public" }, { uploader: userId }],
  })
    .populate("uploader", "username avatar")
    .sort({ createdAt: -1 });

  res.status(200).json(videos);
});

// @desc    Get videos liked by current user
// @route   GET /api/videos/liked
// @access  Private
export const getLikedVideos = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const likedVideos = await Video.find({
    likes: { $in: [userId] },
  })
    .populate("uploader", "username avatar")
    .sort({ createdAt: -1 });

  res.status(200).json(likedVideos);
});

//youTube video get 
export const getYouTubeTrending = asyncHandler(async (req, res) => {
  const { regionCode = "US", maxResults = 10 } = req.query;
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return res.status(500).json({ message: "YouTube API key missing" });

  const response = await axios.get(`${YOUTUBE_API_BASE}/videos`, {
    params: {
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode,
      maxResults,
      key: apiKey,
    },
  });

  res.json(response.data);
});


export default {
  uploadVideo,
  getAllVideos,
  getVideoById,
  updateVideo,
  deleteVideo,
  getMyVideos,
  likeVideo,
  dislikeVideo,
  getTrendingVideos,
  getVideosByCategory,
  searchVideos,
  incrementViews,
  incrementShares,
  getAdminOnlyAllVideos,            // ✅ Admin-only all videos
  getVideos,        // ✅ Public + own
  getLikedVideos,          // ✅ Liked videos
};
