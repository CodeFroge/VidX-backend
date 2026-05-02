import mongoose from 'mongoose';

const playlistSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Playlist title is required'],
            trim: true,
            maxlength: [100, 'Title cannot exceed 100 characters'],
        },
        description: {
            type: String,
            maxlength: [5000, 'Description cannot exceed 5000 characters'],
            default: '',
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        videos: [
            {
                video: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: 'Video',
                    required: true,
                },
                addedAt: {
                    type: Date,
                    default: Date.now,
                },
                note: {
                    type: String,
                    maxlength: [200, 'Note cannot exceed 200 characters'],
                    default: '',
                },
            },
        ],
        thumbnail: {
            type: String,
            default: '', // URL to playlist thumbnail
        },
        visibility: {
            type: String,
            enum: ['public', 'private', 'unlisted'],
            default: 'private',
        },
        isCollaborative: {
            type: Boolean,
            default: false, // Allow others to add videos
        },
        collaborators: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
            },
        ],
        tags: [
            {
                type: String,
                trim: true,
            },
        ],
        totalDuration: {
            type: Number, // in seconds
            default: 0,
        },
        videoCount: {
            type: Number,
            default: 0,
        },
        likes: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
            },
        ],
        dislikes: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
            },
        ],
        views: {
            type: Number,
            default: 0,
        },
        isDeleted: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Indexes for efficient queries
playlistSchema.index({ owner: 1, createdAt: -1 });
playlistSchema.index({ visibility: 1, createdAt: -1 });
playlistSchema.index({ 'videos.video': 1 });

// Virtual for likes count
playlistSchema.virtual('likesCount').get(function () {
    return this.likes.length;
});

// Virtual for dislikes count
playlistSchema.virtual('dislikesCount').get(function () {
    return this.dislikes.length;
});

// Method to update video count and duration
playlistSchema.methods.updateStats = function () {
    this.videoCount = this.videos.length;
    // Note: totalDuration would need to be calculated from video durations
    return this.save();
};

// Method to add video to playlist
playlistSchema.methods.addVideo = function (videoId, note = '') {
    // Check if video already exists
    const existingVideo = this.videos.find(v => v.video.toString() === videoId.toString());
    if (existingVideo) {
        throw new Error('Video already in playlist');
    }

    this.videos.push({
        video: videoId,
        note: note,
    });

    return this.updateStats();
};

// Method to remove video from playlist
playlistSchema.methods.removeVideo = function (videoId) {
    this.videos = this.videos.filter(v => v.video.toString() !== videoId.toString());
    return this.updateStats();
};

// Method to reorder videos
playlistSchema.methods.reorderVideos = function (videoIds) {
    const videoMap = new Map();
    this.videos.forEach(v => videoMap.set(v.video.toString(), v));

    this.videos = videoIds
        .map(id => videoMap.get(id.toString()))
        .filter(Boolean);

    return this.save();
};

const Playlist = mongoose.model('Playlist', playlistSchema);
export default Playlist; 