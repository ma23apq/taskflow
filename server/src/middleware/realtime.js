const { emitToBoard } = require('../realtime');

// Gives handlers req.broadcast(boardId, event, payload), which skips the requesting client.
module.exports = (req, res, next) => {
  const socketId = req.get('X-Socket-Id');
  req.broadcast = (boardId, event, payload) => emitToBoard(boardId, event, payload, socketId);
  next();
};
