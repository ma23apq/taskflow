const Board = require('../models/Board');
const Task = require('../models/Task');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const populateMembers = [
  { path: 'owner', select: 'name email' },
  { path: 'members', select: 'name email' },
];

// Loads a board and verifies the current user may access it.
async function loadBoard(id, user, { ownerOnly = false } = {}) {
  const board = await Board.findById(id);
  if (!board || !board.hasAccess(user.id)) throw ApiError.notFound('Board not found');
  if (ownerOnly && String(board.owner) !== user.id) {
    throw ApiError.forbidden('Only the board owner can do this');
  }
  return board;
}
exports.loadBoard = loadBoard;

exports.list = async (req, res) => {
  const boards = await Board.find({ $or: [{ owner: req.user.id }, { members: req.user.id }] })
    .sort({ updatedAt: -1 })
    .populate(populateMembers)
    .lean();

  const counts = await Task.aggregate([
    { $match: { board: { $in: boards.map((b) => b._id) } } },
    { $group: { _id: '$board', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

  res.json({ boards: boards.map((b) => ({ ...b, taskCount: countMap[String(b._id)] || 0 })) });
};

exports.create = async (req, res) => {
  const board = await Board.create({ ...req.body, owner: req.user.id });
  await board.populate(populateMembers);
  res.status(201).json({ board });
};

exports.get = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user);
  await board.populate(populateMembers);
  const tasks = await Task.find({ board: board.id })
    .sort({ order: 1 })
    .populate('assignee', 'name email');
  res.json({ board, tasks });
};

exports.update = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user, { ownerOnly: true });
  Object.assign(board, req.body);
  await board.save();
  await board.populate(populateMembers);
  res.json({ board });
};

exports.remove = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user, { ownerOnly: true });
  await Task.deleteMany({ board: board.id });
  await board.deleteOne();
  res.status(204).end();
};

exports.addColumn = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user);
  if (board.columns.length >= 10) throw ApiError.badRequest('A board can have at most 10 columns');
  board.columns.push({ title: req.body.title });
  await board.save();
  res.status(201).json({ column: board.columns[board.columns.length - 1] });
};

exports.renameColumn = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user);
  const column = board.columns.id(req.params.columnId);
  if (!column) throw ApiError.notFound('Column not found');
  column.title = req.body.title;
  await board.save();
  res.json({ column });
};

exports.removeColumn = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user);
  const column = board.columns.id(req.params.columnId);
  if (!column) throw ApiError.notFound('Column not found');
  if (await Task.exists({ board: board.id, column: column._id })) {
    throw ApiError.badRequest('Move or delete the tasks in this column first');
  }
  column.deleteOne();
  await board.save();
  res.status(204).end();
};

exports.addMember = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user, { ownerOnly: true });
  const user = await User.findOne({ email: req.body.email });
  if (!user) throw ApiError.notFound('No user with that email');
  if (board.hasAccess(user.id)) throw ApiError.conflict('User is already on this board');
  board.members.push(user._id);
  await board.save();
  await board.populate(populateMembers);
  res.status(201).json({ board });
};

exports.removeMember = async (req, res) => {
  const board = await loadBoard(req.params.id, req.user, { ownerOnly: true });
  board.members = board.members.filter((m) => String(m) !== req.params.userId);
  await board.save();
  await Task.updateMany({ board: board.id, assignee: req.params.userId }, { $unset: { assignee: 1 } });
  await board.populate(populateMembers);
  res.json({ board });
};
