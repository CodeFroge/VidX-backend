import express from "express";

import { verifyToken } from "../middlewares/authMiddleware.js";
import { uploadFields } from "../middlewares/uploadMiddleware.js";
import {
  deleteAccount,
  getMyProfile,
  getUserChannel,
  subscribeUser,
  unsubscribeUser,
  updateProfile,
  getLikedVideos,
  getWatchHistory,
  addToHistory,
  clearHistory,
  removeFromHistory,
  getUserContent,
} from "../controllers/userController.js";

const router = express.Router();

// GET current user profile
router.get("/me", verifyToken, getMyProfile);

// PUT update user profile
router.put("/updateProfile", verifyToken, uploadFields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), updateProfile);

// GET user's liked videos (must be before /:id)
router.get("/liked", verifyToken, getLikedVideos);

// GET user's watch history (must be before /:id)
router.get("/history", verifyToken, getWatchHistory);

// POST add video to watch history
router.post("/history", verifyToken, addToHistory);

// DELETE clear watch history
router.delete("/history", verifyToken, clearHistory);

// DELETE remove video from history
router.delete("/history/:videoId", verifyToken, removeFromHistory);

// DELETE user account (must be before /:id)
router.delete("/delete", verifyToken, deleteAccount);

// GET all content uploaded by user (must be before /:id)
router.get("/getUserUploadedContent/:id", getUserContent);

// GET user channel by ID (must be after all specific routes)
router.get("/:id", getUserChannel);

// POST subscribe to a user
router.post("/:id/subscribe", verifyToken, subscribeUser);

// DELETE unsubscribe from a user
router.delete("/:id/unsubscribe", verifyToken, unsubscribeUser);

export default router;
