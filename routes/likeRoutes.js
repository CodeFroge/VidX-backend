// routes/likeRoutes.js
import express from "express";
import {
  toggleLikeDislike,
  getLikesDislikesCount,
  getUserLikeStatus,
} from "../controllers/likeController.js";
import { verifyToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Toggle like/dislike
router.post("/toggleLikeDislike", verifyToken, toggleLikeDislike);

// Get like/dislike count
router.get(
  "/getLikesDislikesCount/:targetType/:targetId",
  getLikesDislikesCount
);

// Get current user’s like/dislike
router.get(
  "/getUserLikeStatus/:targetType/:targetId",
  verifyToken,
  getUserLikeStatus
);

export default router;
