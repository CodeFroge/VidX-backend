import Playlist from '../models/Playlist.js';
import Video from '../models/Video.js';
import asyncHandler from '../utils/asyncHandler.js';

// @desc    Create a new playlist
// @route   POST /api/playlists
// @access  Private
export const createPlaylist = asyncHandler(async (req, res) => {
    const { title, description, visibility, isCollaborative, tags } = req.body;

    if (!title) {
        res.status(400);
        throw new Error('Playlist title is required');
    }

    const playlist = new Playlist({
        title,
        description: description || '',
        owner: req.user._id,
        visibility: visibility || 'private',
        isCollaborative: isCollaborative || false,
        tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
    });

    const createdPlaylist = await playlist.save();
    const populatedPlaylist = await Playlist.findById(createdPlaylist._id)
        .populate('owner', 'username avatar');

    res.status(201).json(populatedPlaylist);
});

// @desc    Get user's playlists
// @route   GET /api/playlists/my
// @access  Private
export const getMyPlaylists = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const playlists = await Playlist.find({
        owner: req.user._id,
        isDeleted: false
    })
        .populate('owner', 'username avatar')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

    const total = await Playlist.countDocuments({
        owner: req.user._id,
        isDeleted: false
    });

    res.status(200).json({
        playlists,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalPlaylists: total,
            hasNextPage: skip + playlists.length < total,
            hasPrevPage: page > 1
        }
    });
});

// @desc    Get public playlists
// @route   GET /api/playlists/public
// @access  Public
export const getPublicPlaylists = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, owner } = req.query;
    const skip = (page - 1) * limit;

    let query = {
        visibility: 'public',
        isDeleted: false
    };

    if (owner) {
        query.owner = owner;
    }

    const playlists = await Playlist.find(query)
        .populate('owner', 'username avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

    const total = await Playlist.countDocuments(query);

    res.status(200).json({
        playlists,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / limit),
            totalPlaylists: total,
            hasNextPage: skip + playlists.length < total,
            hasPrevPage: page > 1
        }
    });
});

// @desc    Get playlist by ID
// @route   GET /api/playlists/:id
// @access  Public/Private (depending on visibility)
export const getPlaylistById = asyncHandler(async (req, res) => {
    const playlist = await Playlist.findById(req.params.id)
        .populate('owner', 'username avatar subscribersCount')
        .populate({
            path: 'videos.video',
            populate: {
                path: 'uploader',
                select: 'username avatar'
            }
        })
        .populate('collaborators', 'username avatar');

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    // Check visibility
    if (playlist.visibility === 'private' && playlist.owner._id.toString() !== req.user?._id?.toString()) {
        res.status(403);
        throw new Error('Access denied');
    }

    // Increment views if public
    if (playlist.visibility === 'public') {
        playlist.views += 1;
        await playlist.save();
    }

    res.status(200).json(playlist);
});

// @desc    Update playlist
// @route   PUT /api/playlists/:id
// @access  Private (owner only)
export const updatePlaylist = asyncHandler(async (req, res) => {
    const { title, description, visibility, isCollaborative, tags } = req.body;

    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    if (playlist.owner.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to update this playlist');
    }

    if (title) playlist.title = title;
    if (description !== undefined) playlist.description = description;
    if (visibility) playlist.visibility = visibility;
    if (isCollaborative !== undefined) playlist.isCollaborative = isCollaborative;
    if (tags) playlist.tags = tags.split(',').map(tag => tag.trim());

    const updatedPlaylist = await playlist.save();
    const populatedPlaylist = await Playlist.findById(updatedPlaylist._id)
        .populate('owner', 'username avatar');

    res.status(200).json(populatedPlaylist);
});

// @desc    Delete playlist
// @route   DELETE /api/playlists/:id
// @access  Private (owner only)
export const deletePlaylist = asyncHandler(async (req, res) => {
    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    if (playlist.owner.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to delete this playlist');
    }

    playlist.isDeleted = true;
    await playlist.save();

    res.status(200).json({ message: 'Playlist deleted successfully' });
});

// @desc    Add video to playlist
// @route   POST /api/playlists/:id/videos
// @access  Private
export const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const { videoId, note } = req.body;

    if (!videoId) {
        res.status(400);
        throw new Error('Video ID is required');
    }

    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    // Check if user can modify playlist
    const canModify = playlist.owner.toString() === req.user._id.toString() ||
        (playlist.isCollaborative && playlist.collaborators.includes(req.user._id));

    if (!canModify) {
        res.status(403);
        throw new Error('Not authorized to modify this playlist');
    }

    // Check if video exists
    const video = await Video.findById(videoId);
    if (!video) {
        res.status(404);
        throw new Error('Video not found');
    }

    try {
        await playlist.addVideo(videoId, note || '');
        const updatedPlaylist = await Playlist.findById(playlist._id)
            .populate('owner', 'username avatar')
            .populate({
                path: 'videos.video',
                populate: {
                    path: 'uploader',
                    select: 'username avatar'
                }
            });

        res.status(200).json(updatedPlaylist);
    } catch (error) {
        res.status(400);
        throw new Error(error.message);
    }
});

// @desc    Remove video from playlist
// @route   DELETE /api/playlists/:id/videos/:videoId
// @access  Private
export const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    // Check if user can modify playlist
    const canModify = playlist.owner.toString() === req.user._id.toString() ||
        (playlist.isCollaborative && playlist.collaborators.includes(req.user._id));

    if (!canModify) {
        res.status(403);
        throw new Error('Not authorized to modify this playlist');
    }

    await playlist.removeVideo(videoId);
    const updatedPlaylist = await Playlist.findById(playlist._id)
        .populate('owner', 'username avatar')
        .populate({
            path: 'videos.video',
            populate: {
                path: 'uploader',
                select: 'username avatar'
            }
        });

    res.status(200).json(updatedPlaylist);
});

// @desc    Reorder videos in playlist
// @route   PUT /api/playlists/:id/reorder
// @access  Private
export const reorderPlaylistVideos = asyncHandler(async (req, res) => {
    const { videoIds } = req.body;

    if (!videoIds || !Array.isArray(videoIds)) {
        res.status(400);
        throw new Error('Video IDs array is required');
    }

    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    if (playlist.owner.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to modify this playlist');
    }

    await playlist.reorderVideos(videoIds);
    const updatedPlaylist = await Playlist.findById(playlist._id)
        .populate('owner', 'username avatar')
        .populate({
            path: 'videos.video',
            populate: {
                path: 'uploader',
                select: 'username avatar'
            }
        });

    res.status(200).json(updatedPlaylist);
});

// @desc    Like/Unlike playlist
// @route   POST /api/playlists/:id/like
// @access  Private
export const togglePlaylistLike = asyncHandler(async (req, res) => {
    const playlist = await Playlist.findById(req.params.id);

    if (!playlist || playlist.isDeleted) {
        res.status(404);
        throw new Error('Playlist not found');
    }

    const likeIndex = playlist.likes.indexOf(req.user._id);
    const dislikeIndex = playlist.dislikes.indexOf(req.user._id);

    if (likeIndex > -1) {
        // Unlike
        playlist.likes.splice(likeIndex, 1);
    } else {
        // Like
        playlist.likes.push(req.user._id);
        // Remove from dislikes if exists
        if (dislikeIndex > -1) {
            playlist.dislikes.splice(dislikeIndex, 1);
        }
    }

    await playlist.save();

    res.status(200).json({
        message: likeIndex > -1 ? 'Playlist unliked' : 'Playlist liked',
        likesCount: playlist.likes.length,
        dislikesCount: playlist.dislikes.length
    });
});

export default {
    createPlaylist,
    getMyPlaylists,
    getPublicPlaylists,
    getPlaylistById,
    updatePlaylist,
    deletePlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    reorderPlaylistVideos,
    togglePlaylistLike
}; 