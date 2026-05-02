// models/Like.js
import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetType: {
      type: String,
      required: true,
      enum: ['Video', 'Comment', 'Story'], // ✅ Added Story
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'targetType', // Dynamic reference
    },
    type: {
      type: String,
      required: true,
      enum: ['like', 'dislike'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

likeSchema.index({ user: 1, targetType: 1, targetId: 1 }, { unique: true });

const Like = mongoose.model('Like', likeSchema);
export default Like;
