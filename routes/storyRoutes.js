import express from "express";
import {
  uploadStory,
  getStories,
  getStoryById,
  updateStory,
  deleteStory,
  getMyStories,
  getAllStories,
  likeStory,
  dislikeStory,
  getLikedStories,
  getTrendingStories,
  searchStories,
  getStoriesByCategory,
  incrementStoryViews,
} from "../controllers/storyController.js";

import { verifyAdmin, verifyToken } from "../middlewares/authMiddleware.js";
import upload, { uploadSingle } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

// ==============================
// @route   POST /api/stories
// @desc    Upload a new story (logged-in user)
// ==============================
// Upload story with image/video file
router.post("/uploadStory", verifyToken, upload.single("file"), uploadStory);

// ==============================
// @route   GET /api/stories
// @desc    Get public stories + user's own private stories
// ==============================
router.get("/getStory", verifyToken, getStories);

// ==============================
// @route   GET /api/stories/my
// @desc    Get all stories created by the logged-in user
// ==============================
router.get("/getMystory", verifyToken, getMyStories);

// ==============================
// @route   GET /api/stories/all
// @desc    Admin: Get all stories in the system
// ==============================
router.get("/getAllStory", getAllStories);

// ==============================
// @route   GET /api/stories/:id
// @desc    Get a single story by ID
// ==============================
router.get("/getStoryById/:id", verifyToken, getStoryById);

// ==============================
// @route   PUT /api/stories/:id
// @desc    Update a story (owner only)
// ==============================
router.put("/updateStoryById/:id", verifyToken, updateStory);

// ==============================
// @route   DELETE /api/stories/:id
// @desc    Delete a story (owner only)
// ==============================
router.delete("/deletetStoryById/:id", verifyToken, deleteStory);

router.post("/StoryLike/:id", verifyToken, likeStory);
router.post("/StorydisLike/:id", verifyToken, dislikeStory);
router.get("/getLikedStories", verifyToken, getLikedStories);
router.get("/trending", getTrendingStories);
router.get("/search", searchStories); // Public search
// ✅ Get stories by category
router.get("/GetStoriesByCategory/:category", verifyToken, getStoriesByCategory);

// ✅ Increment story views
router.post("/incrementStroyViwes/:id", incrementStoryViews);
export default router;
