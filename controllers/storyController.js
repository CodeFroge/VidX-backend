// controllers/storyController.js
import Story from "../models/Story.js";
import User from "../models/User.js";
import Channel from "../models/Channel.js";
import asyncHandler from "express-async-handler";

// @desc Upload a new story (image or video)
// @route POST /api/stories/uploadStory?folder=stories
// @access Private
export const uploadStory = async (req, res) => {
  console.log("🚀 I AM GOING TO UPLOAD A STORY");

  try {
    const { title, content, visibility, mediaType, isPremium } = req.body;

    if (!req.file) {
      return res
        .status(400)
        .json({ message: "Please upload an image or video file." });
    }

    // ✅ Use dynamic folder from file path
    const filePath = req.file.path.replace(/\\/g, "/"); // Windows fix
    const fileUrl = `${req.protocol}://${req.get("host")}/${filePath}`;

    // Ensure user has an associated channel (required by Story schema)
    let channelId = req.user?.channel;

    // If user does not yet have a channel, find it and store it on the user document
    if (!channelId) {
      const existingChannel = await Channel.findOne({ user: req.user._id });
      if (existingChannel) {
        channelId = existingChannel._id;
        await User.findByIdAndUpdate(req.user._id, { channel: channelId });
      }
    }

    // Auto-create channel when missing (like YouTube auto-creating a channel for first upload)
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

      const updatedUser = {
        channel: channelId,
      };
      if (req.user.role !== "admin" && req.user.role !== "creator") {
        updatedUser.role = "creator";
      }
      await User.findByIdAndUpdate(req.user._id, updatedUser);
    }

    const story = await Story.create({
      title,
      content,
      mediaUrl: fileUrl,
      mediaType,
      visibility,
      owner: req.user._id,
      channel: channelId,
      isPremium: isPremium === "true" || isPremium === true,
    });

    res.status(201).json(story);
  } catch (err) {
    console.error("❌ Upload error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// ==============================
// @desc    Get all visible stories
// @route   GET /api/stories
// @access  Private
// ==============================
export const getStories = async (req, res, next) => {
  try {
    const stories = await Story.find({
      $or: [{ visibility: "public" }, { owner: req.user._id }],
    })
      .populate("owner", "username avatar")
      .sort({ createdAt: -1 });

    res.status(200).json(stories);
  } catch (err) {
    next(err);
  }
};

// ==============================
// @desc    Get a single story by ID
// @route   GET /api/stories/:id
// @access  Private
// ==============================
export const getStoryById = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id).populate(
      "owner",
      "username avatar"
    );

    if (!story) return res.status(404).json({ message: "Story not found" });

    const isOwner = story.owner._id.equals(req.user._id);
    if (story.visibility === "private" && !isOwner) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.status(200).json(story);
  } catch (err) {
    next(err);
  }
};

// ==============================
// @desc    Update a story
// @route   PUT /api/stories/:id
// @access  Private (Owner only)
// ==============================
export const updateStory = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id);

    if (!story) return res.status(404).json({ message: "Story not found" });
    if (!story.owner.equals(req.user._id)) {
      return res
        .status(403)
        .json({ message: "Not authorized to update this story" });
    }

    const { title, content, mediaUrl, mediaType, visibility } = req.body;

    story.title = title || story.title;
    story.content = content || story.content;
    story.mediaUrl = mediaUrl || story.mediaUrl;
    story.mediaType = mediaType || story.mediaType;
    story.visibility = visibility || story.visibility;

    const updatedStory = await story.save();
    res.status(200).json(updatedStory);
  } catch (err) {
    next(err);
  }
};

// ==============================
// @desc    Delete a story
// @route   DELETE /api/stories/:id
// @access  Private (Owner only)
// ==============================
export const deleteStory = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id);

    if (!story) return res.status(404).json({ message: "Story not found" });
    if (!story.owner.equals(req.user._id)) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete this story" });
    }

    await story.deleteOne();
    res.status(200).json({ message: "Story deleted successfully" });
  } catch (err) {
    next(err);
  }
};

// ==============================
// @desc    Get all stories of the logged-in user
// @route   GET /api/stories/my
// @access  Private
// ==============================
export const getMyStories = async (req, res, next) => {
  try {
    const myStories = await Story.find({ owner: req.user._id }).sort({
      createdAt: -1,
    });
    res.status(200).json(myStories);
  } catch (err) {
    next(err);
  }
};

// ==============================
// @desc    Admin: Get all stories (including expired)
// @route   GET /api/stories/all
// @access  Admin
// ==============================
export const getAllStories = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const skip = (page - 1) * limit;

  const query = {
    visibility: "public",
  };

  const stories = await Story.find(query)
    .populate("owner", "username avatar")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Story.countDocuments(query);

  res.status(200).json({
    stories,
    pagination: {
      totalStories: total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
    },
  });
});
// @desc Like a story
// @route POST /api/stories/like/:id
// @access Private
export const likeStory = asyncHandler(async (req, res) => {
  const story = await Story.findById(req.params.id);

  if (!story) {
    res.status(404);
    throw new Error("Story not found");
  }

  const userId = req.user._id;

  if (story.likes.includes(userId)) {
    res.status(400);
    throw new Error("You already liked this story");
  }

  story.likes.push(userId);
  await story.save();

  res.status(200).json({ message: "Story liked successfully" });
});

// @desc Remove like from a story
// @route POST /api/stories/dislike/:id
// @access Private
export const dislikeStory = asyncHandler(async (req, res) => {
  const story = await Story.findById(req.params.id);

  if (!story) {
    res.status(404);
    throw new Error("Story not found");
  }

  const userId = req.user._id;

  if (!story.likes.includes(userId)) {
    res.status(400);
    throw new Error("You have not liked this story");
  }

  story.likes = story.likes.filter((id) => id.toString() !== userId.toString());
  await story.save();

  res.status(200).json({ message: "Like removed from story" });
});

// @desc Get stories liked by current user
// @route GET /api/stories/liked
// @access Private
export const getLikedStories = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const likedStories = await Story.find({
    likes: { $in: [userId] },
  })
    .populate("owner", "username avatar")
    .sort({ createdAt: -1 });

  res.status(200).json(likedStories);
});

// @desc Get trending stories sorted by number of likes
// @route GET /api/stories/trending
// @access Public
export const getTrendingStories = asyncHandler(async (req, res) => {
  const trendingStories = await Story.find({
    visibility: "public",
  })
    .populate("owner", "username avatar")
    .sort({ likes: -1, createdAt: -1 }) // sort by likes first, then newest
    .limit(20);

  res.status(200).json(trendingStories);
});

// @desc    Search stories
// @route   GET /api/stories/search
// @access  Public

export const searchStories = asyncHandler(async (req, res) => {
  const { q: query, page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  if (!query) {
    res.status(400);
    throw new Error("Search query is required.");
  }

  const searchQuery = {
    visibility: "public",
    $or: [
      { title: { $regex: query, $options: "i" } },
      { content: { $regex: query, $options: "i" } },
    ],
  };

  const stories = await Story.find(searchQuery)
    .populate("owner", "username avatar")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  const total = await Story.countDocuments(searchQuery);

  res.status(200).json({
    stories,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
      totalStories: total,
      hasNextPage: skip + stories.length < total,
      hasPrevPage: page > 1,
    },
  });
});

export const getStoriesByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const userId = req.user._id;

  const stories = await Story.find({
    category,
    $or: [{ visibility: "public" }, { owner: userId }],
  })
    .populate("owner", "username avatar")
    .sort({ createdAt: -1 });

  res.status(200).json(stories);
});

// @desc    Increment story views
// @route   POST /api/stories/:id/views
// @access  Public
export const incrementStoryViews = asyncHandler(async (req, res) => {
  const story = await Story.findById(req.params.id);

  if (!story) {
    res.status(404);
    throw new Error("Story not found.");
  }

  story.views = (story.views || 0) + 1;
  await story.save();

  res.status(200).json({ views: story.views });
});
