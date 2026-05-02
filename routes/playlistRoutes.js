import express from "express";
import {
    createPlaylist,
    getMyPlaylists,
    getPublicPlaylists,
    getPlaylistById,
    updatePlaylist,
    deletePlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    reorderPlaylistVideos,
    togglePlaylistLike,
} from "../controllers/playlistController.js";
import { verifyToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

// @route   POST /api/playlists
// @desc    Create a new playlist
// @access  Private
router.post("/", verifyToken, createPlaylist);

// @route   GET /api/playlists/my
// @desc    Get user's playlists
// @access  Private
router.get("/my", verifyToken, getMyPlaylists);

// @route   GET /api/playlists/public
// @desc    Get public playlists
// @access  Public
router.get("/public", getPublicPlaylists);

// @route   GET /api/playlists/:id
// @desc    Get playlist by ID
// @access  Public/Private (depending on visibility)
router.get("/:id", getPlaylistById);

// @route   PUT /api/playlists/:id
// @desc    Update playlist
// @access  Private (owner only)
router.put("/:id", verifyToken, updatePlaylist);

// @route   DELETE /api/playlists/:id
// @desc    Delete playlist
// @access  Private (owner only)
router.delete("/:id", verifyToken, deletePlaylist);

// @route   POST /api/playlists/:id/videos
// @desc    Add video to playlist
// @access  Private
router.post("/:id/videos", verifyToken, addVideoToPlaylist);

// @route   DELETE /api/playlists/:id/videos/:videoId
// @desc    Remove video from playlist
// @access  Private
router.delete("/:id/videos/:videoId", verifyToken, removeVideoFromPlaylist);

// @route   PUT /api/playlists/:id/reorder
// @desc    Reorder videos in playlist
// @access  Private
router.put("/:id/reorder", verifyToken, reorderPlaylistVideos);

// @route   POST /api/playlists/:id/like
// @desc    Like/Unlike playlist
// @access  Private
router.post("/:id/like", verifyToken, togglePlaylistLike);

export default router; 