const Task = require('../models/Task');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const { loadBoard } = require('./boardController');

// Adds commentCount to each task (plain objects, ready for JSON).
async function withCommentCounts(tasks) {
  const { countByTask } = require('./commentController');
  const counts = await countByTask(tasks.map((t) => t._id));
  return tasks.map((t) => ({ ...t.toJSON(), commentCount: counts[String(t._id)] || 0 }));
}
exports.withCommentCounts = withCommentCounts;

function assertColumn(board, columnId) {
  if (!board.columns.id(columnId)) throw ApiError.badRequest('Column does not belong to this board');
}

function assertAssignee(board, assignee) {
  if (assignee && !board.hasAccess(assignee)) throw ApiError.badRequest('Assignee must be a board member');
}

async function loadTask(boardId, taskId) {
  const task = await Task.findOne({ _id: taskId, board: boardId });
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

exports.list = async (req, res) => {
  const board = await loadBoard(req.params.boardId, req.user);
  const { q, priority, assignee } = req.validated;
  const filter = { board: board.id };
  if (q) filter.$text = { $search: q };
  if (priority) filter.priority = priority;
  if (assignee) filter.assignee = assignee;
  const tasks = await Task.find(filter).sort({ order: 1 }).populate('assignee', 'name email');
  res.json({ tasks: await withCommentCounts(tasks) });
};

exports.create = async (req, res) => {
  const board = await loadBoard(req.params.boardId, req.user);
  assertColumn(board, req.body.column);
  assertAssignee(board, req.body.assignee);

  const last = await Task.findOne({ board: board.id, column: req.body.column }).sort({ order: -1 });
  const task = await Task.create({
    ...req.body,
    board: board.id,
    createdBy: req.user.id,
    order: last ? last.order + 1 : 0,
  });
  await task.populate('assignee', 'name email');
  req.broadcast(board.id, 'task:created', { task });
  res.status(201).json({ task });
};

exports.update = async (req, res) => {
  const board = await loadBoard(req.params.boardId, req.user);
  assertAssignee(board, req.body.assignee);
  const task = await loadTask(board.id, req.params.taskId);
  Object.assign(task, req.body);
  await task.save();
  await task.populate('assignee', 'name email');
  req.broadcast(board.id, 'task:updated', { task });
  res.json({ task });
};

// Moves a task to `column` at position `order`, renumbering the destination column.
exports.move = async (req, res) => {
  const board = await loadBoard(req.params.boardId, req.user);
  const { column, order } = req.body;
  assertColumn(board, column);
  const task = await loadTask(board.id, req.params.taskId);

  const siblings = await Task.find({ board: board.id, column, _id: { $ne: task._id } }).sort({ order: 1 });
  const index = Math.min(order, siblings.length);
  siblings.splice(index, 0, task);

  await Task.bulkWrite(
    siblings.map((t, i) => ({
      updateOne: { filter: { _id: t._id }, update: { $set: { order: i, column } } },
    }))
  );

  const updated = await Task.findById(task._id).populate('assignee', 'name email');
  // Send the new order of the whole destination column so other clients match exactly.
  req.broadcast(board.id, 'task:moved', {
    task: updated,
    order: siblings.map((t, i) => ({ _id: t._id, column, order: i })),
  });
  res.json({ task: updated });
};

exports.remove = async (req, res) => {
  const board = await loadBoard(req.params.boardId, req.user);
  const task = await loadTask(board.id, req.params.taskId);
  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();
  req.broadcast(board.id, 'task:deleted', { taskId: task.id });
  res.status(204).end();
};
