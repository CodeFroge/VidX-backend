import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Video title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },

    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },

    videoUrl: {
      type: String,
      required: [true, "Video URL is required"],
    },

    thumbnailUrl: {
      type: String,
      required: [true, "Thumbnail URL is required"],
    },

    duration: {
      type: String,
      required: [true, "Video duration is required"],
    },

    views: {
      type: Number,
      default: 0,
    },
    shareCount: {
      type: Number,
      default: 0,
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    dislikes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    comments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Comment",
      },
    ],

    category: {
      type: String,
      enum: [
        "Music",
        "Gaming",
        "Education",
        "Sports",
        "News",
        "Entertainment",
        "Technology",
        "Other",
      ],
      default: "Other",
    },

    tags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],

    uploader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    visibility: {
      type: String,
      enum: ["public", "private", "unlisted"],
      default: "public",
    },

    isStory: {
      type: Boolean,
      default: false,
    },
    channel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Channel",
      required: true,
    },
    scheduledAt: {
      type: Date, // for future scheduled publishing (optional)
    },
    isPremium: {
      type: Boolean,
      default: false, // marks if video is premium content
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // includes createdAt and updatedAt
  }
);

const Video = mongoose.model("Video", videoSchema);
export default Video;
