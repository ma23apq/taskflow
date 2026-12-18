// Real-time layer: authenticated Socket.IO connections grouped into one room per board.
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('./config/env');
const User = require('./models/User');
const Board = require('./models/Board');

let io = null;
const room = (boardId) => `board:${boardId}`;

// Unique users currently connected to a board's room.
async function presence(boardId) {
  const sockets = await io.in(room(boardId)).fetchSockets();
  const users = new Map(sockets.map((s) => [s.data.user.id, s.data.user]));
  return [...users.values()];
}

async function broadcastPresence(boardId) {
  io.to(room(boardId)).emit('presence', { boardId, users: await presence(boardId) });
}

function initRealtime(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.CLIENT_URL.split(',') } });

  // Verify the JWT sent in the handshake before accepting the connection.
  io.use(async (socket, next) => {
    try {
      const { sub } = jwt.verify(socket.handshake.auth?.token, env.JWT_SECRET);
      const user = await User.findById(sub);
      if (!user) throw new Error('User not found');
      socket.data.user = { id: user.id, name: user.name, email: user.email };
      socket.data.boards = new Set();
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('board:join', async (boardId, ack = () => {}) => {
      try {
        const board = await Board.findById(boardId);
        if (!board || !board.hasAccess(socket.data.user.id)) return ack({ error: 'Board not found' });
        await socket.join(room(boardId));
        socket.data.boards.add(String(boardId));
        ack({ ok: true });
        broadcastPresence(boardId);
      } catch {
        ack({ error: 'Could not join board' });
      }
    });

    socket.on('board:leave', async (boardId) => {
      await socket.leave(room(boardId));
      socket.data.boards.delete(String(boardId));
      broadcastPresence(boardId);
    });

    socket.on('disconnect', () => {
      socket.data.boards.forEach((boardId) => broadcastPresence(boardId));
    });
  });

  return io;
}

/**
 * Sends an event to everyone viewing a board. `exceptSocketId` (from the
 * X-Socket-Id request header) skips the client that made the change, since
 * it already updated its own UI from the HTTP response.
 */
function emitToBoard(boardId, event, payload, exceptSocketId) {
  if (!io) return;
  let target = io.to(room(boardId));
  if (exceptSocketId) target = target.except(exceptSocketId);
  target.emit(event, { boardId: String(boardId), ...payload });
}

// Removes a user's sockets from a board room, e.g. after they are removed as a member.
async function kickFromBoard(boardId, userId) {
  if (!io) return;
  const sockets = await io.in(room(boardId)).fetchSockets();
  sockets.filter((s) => s.data.user.id === String(userId)).forEach((s) => {
    s.emit('board:removed', { boardId: String(boardId) });
    s.leave(room(boardId));
    s.data.boards.delete(String(boardId));
  });
  broadcastPresence(boardId);
}

function closeRealtime() {
  if (io) io.close();
  io = null;
}

module.exports = { initRealtime, emitToBoard, kickFromBoard, closeRealtime };
