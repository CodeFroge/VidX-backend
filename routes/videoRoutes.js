import express from "express";

import { verifyAdmin, verifyToken } from "../middlewares/authMiddleware.js";
import { authorizeRole } from "../middlewares/roleMiddleware.js";
import upload, { uploadSingle } from "../middlewares/uploadMiddleware.js";

import {
  deleteVideo,
  getAllVideos,
  getMyVideos,
  getVideoById,
  updateVideo,
  uploadVideo,
  getTrendingVideos,
  getSubscriptionFeed,
  getRecommendedVideos,
  getContinueWatching,
  getVideosByCategory,
  searchVideos,
  incrementViews,
  incrementShares,
  getAdminOnlyAllVideos,
  getVideos,
  getLikedVideos,
} from "../controllers/videoController.js";

const router = express.Router();

// @route   POST /api/videos
// @desc    Upload new video
// @access  Private
router.post(
  "/uploadVideo",
  verifyToken,
  authorizeRole("creator", "admin"),
  upload.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  uploadVideo
);

// @route   GET /api/videos
// @desc    Get all videos with pagination and filters
// @access  Public
router.get("/getAllVideo", getAllVideos);

// @route   GET /api/videos/trending
// @desc    Get trending videos
// @access  Public
router.get("/getTrendingVideo", getTrendingVideos);

// @route   GET /api/videos/subscriptions
// @desc    Get videos from channels the user is subscribed to
// @access  Private
router.get("/subscriptions", verifyToken, getSubscriptionFeed);

// @route   GET /api/videos/recommended
// @desc    Get recommended videos based on watch history
// @access  Private
router.get("/recommended", verifyToken, getRecommendedVideos);

// @route   GET /api/videos/continue
// @desc    Get continue-watching list
// @access  Private
router.get("/continue", verifyToken, getContinueWatching);

// @route   GET /api/videos/search
// @desc    Search videos
// @access  Public
router.get("/searchVideo", searchVideos);

// @route   GET /api/videos/category/:category
// @desc    Get videos by category
// @access  Public
router.get("/getVideosBycategory/:category", getVideosByCategory);

// @route   GET /api/videos/my-uploads
// @desc    Get videos uploaded by current user
// @access  Private
router.get("/MyVideos", verifyToken, getMyVideos);

// @route   GET /api/videos/:id
// @desc    Get single video by ID
// @access  Public
router.get("/getVideoById/:id", getVideoById);

// @route   POST /api/videos/:id/views
// @desc    Increment video views
// @access  Public
router.post("/incrementViews/:id", incrementViews);

// @route   POST /api/videos/:id/share
// @desc    Increment video shares
// @access  Public
router.post("/incrementShares/:id", incrementShares);

// @route   PUT /api/videos/:id
// @desc    Update a video
// @access  Private (Owner only)
router.put("/updateVideo/:id", verifyToken, uploadSingle("video"), updateVideo);

// @route   DELETE /api/videos/:id
// @desc    Delete a video
// @access  Private (Owner only)
router.delete("/deleteVideo/:id", verifyToken, deleteVideo);


// ✅ Get all videos (admin only)
router.get("/GetAllAdminOnlyVideos", verifyToken, verifyAdmin, getAdminOnlyAllVideos);

// ✅ Get public + own videos
router.get("/GetPublicOrOwnVideos", verifyToken, getVideos);

// ✅ Get liked videos
router.get("/GetLikedVideos", verifyToken, getLikedVideos);
export default router;
