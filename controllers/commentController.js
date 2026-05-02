import Comment from "../models/Comment.js";
import Video from "../models/Video.js";
import asyncHandler from "express-async-handler";

// @desc    Add a new comment to a video
// @route   POST /api/comments/:videoId
// @access  Private
export const addComment = asyncHandler(async (req, res) => {
  const { content, parentCommentId } = req.body;
  const { videoId } = req.params;

  if (!content) {
    res.status(400);
    throw new Error("Comment content cannot be empty");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }

  const comment = new Comment({
    author: req.user._id, // ✅ correct field
    video: videoId,
    text: content, // ✅ match `text`
    parentComment: parentCommentId || null,
  });

  const savedComment = await comment.save();
  await Video.findByIdAndUpdate(videoId, { $addToSet: { comments: savedComment._id } });

  res
    .status(201)
    .json(await savedComment.populate("author", "username avatar"));
});

// @desc    Get all comments for a video (with nested replies)
// @route   GET /api/comments/:videoId
// @access  Public
export const getVideoComments = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  const comments = await Comment.find({
    video: videoId,
    parentComment: null,
    isDeleted: false,
  })
    .populate("author", "username avatar")
    .sort({ createdAt: -1 });

  // Optionally: fetch replies if needed
  const repliesMap = {};
  const allReplies = await Comment.find({
    video: videoId,
    parentComment: { $ne: null },
    isDeleted: false,
  }).populate("author", "username avatar");

  allReplies.forEach((reply) => {
    if (!repliesMap[reply.parentComment]) repliesMap[reply.parentComment] = [];
    repliesMap[reply.parentComment].push(reply);
  });

  const structured = comments.map((comment) => ({
    ...comment.toObject(),
    replies: repliesMap[comment._id] || [],
  }));

  res.status(200).json(structured);
});

// @desc    Update a comment
// @route   PUT /api/comments/:id
// @access  Private (owner only)
export const updateComment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { text } = req.body;

  console.log("COMMENT ID:", id, "New Text:", text);

  const comment = await Comment.findById(id);

  if (!comment || comment.isDeleted) {
    res.status(404);
    throw new Error("Comment not found");
  }

  if (comment.author.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to update this comment");
  }

  // Update the comment
  if (typeof text === "string" && text.trim()) {
    comment.text = text.trim();
    comment.isEdited = true;
    comment.updatedAt = new Date();
  }

  const updated = await comment.save();

  // Populate author (your schema uses 'author')
  const populatedComment = await updated.populate("author", "username avatar");

  res.status(200).json(populatedComment);
});
// @desc    Delete a comment (soft delete)
// @route   DELETE /api/comments/:id
// @access  Private (owner only)
export const deleteComment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const comment = await Comment.findById(id);
  if (!comment || comment.isDeleted) {
    res.status(404);
    throw new Error("Comment not found");
  }

  if (comment.author.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to delete this comment");
  }

  comment.isDeleted = true;
  comment.text = "[deleted]";
  await comment.save();
  await Video.findByIdAndUpdate(comment.video, { $pull: { comments: comment._id } });

  res.status(200).json({ message: "Comment deleted (soft deleted)" });
});
