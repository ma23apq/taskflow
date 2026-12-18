const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const { loadBoard } = require('./boardController');

const AUTHOR = { path: 'author', select: 'name email' };

async function loadContext(req) {
  const board = await loadBoard(req.params.boardId, req.user);
  const task = await Task.exists({ _id: req.params.taskId, board: board.id });
  if (!task) throw ApiError.notFound('Task not found');
  return board;
}

async function loadComment(req) {
  const comment = await Comment.findOne({ _id: req.params.commentId, task: req.params.taskId });
  if (!comment) throw ApiError.notFound('Comment not found');
  return comment;
}

// Number of comments per task, as { taskId: count }.
exports.countByTask = async (taskIds) => {
  const counts = await Comment.aggregate([
    { $match: { task: { $in: taskIds.map((id) => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: '$task', count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
};

exports.list = async (req, res) => {
  await loadContext(req);
  const comments = await Comment.find({ task: req.params.taskId }).sort({ createdAt: 1 }).populate(AUTHOR);
  res.json({ comments });
};

exports.create = async (req, res) => {
  const board = await loadContext(req);
  const comment = await Comment.create({
    task: req.params.taskId,
    board: board.id,
    author: req.user.id,
    body: req.body.body,
  });
  await comment.populate(AUTHOR);
  req.broadcast(board.id, 'comment:created', { taskId: req.params.taskId, comment });
  res.status(201).json({ comment });
};

// Only the author can edit their comment.
exports.update = async (req, res) => {
  const board = await loadContext(req);
  const comment = await loadComment(req);
  if (String(comment.author) !== req.user.id) throw ApiError.forbidden('You can only edit your own comments');
  comment.body = req.body.body;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate(AUTHOR);
  req.broadcast(board.id, 'comment:updated', { taskId: req.params.taskId, comment });
  res.json({ comment });
};

// The author or the board owner can delete a comment.
exports.remove = async (req, res) => {
  const board = await loadContext(req);
  const comment = await loadComment(req);
  const isAuthor = String(comment.author) === req.user.id;
  const isOwner = String(board.owner) === req.user.id;
  if (!isAuthor && !isOwner) throw ApiError.forbidden('You can only delete your own comments');
  await comment.deleteOne();
  req.broadcast(board.id, 'comment:deleted', { taskId: req.params.taskId, commentId: comment.id });
  res.status(204).end();
};
