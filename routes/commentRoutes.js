import express from "express";
import {
  addComment,
  getVideoComments,
  updateComment,
  deleteComment,
} from "../controllers/commentController.js";
import { verifyToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

// @route   POST /api/comments/:videoId
// @desc    Add a new comment to a video
// @access  Private
router.post("/addComment/:videoId", verifyToken, addComment);

// @route   GET /api/comments/:videoId
// @desc    Get all comments for a video (with nested replies)
// @access  Public
router.get("/getVideoComment/:videoId", getVideoComments);

// @route   PUT /api/comments/:id
// @desc    Update a comment
// @access  Private (Owner only)
router.put("/updateComment/:id", verifyToken, updateComment);

// @route   DELETE /api/comments/:id
// @desc    Soft delete a comment
// @access  Private (Owner only)
router.delete("/deleteComment/:id", verifyToken, deleteComment);

export default router;
