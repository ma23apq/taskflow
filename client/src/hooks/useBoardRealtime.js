import { useEffect, useState } from 'react';
import { getSocket } from '../socket';

export const upsert = (list, item) =>
  list.some((t) => t._id === item._id) ? list.map((t) => (t._id === item._id ? item : t)) : [...list, item];

/**
 * Keeps a board in sync with changes other people make.
 * Joins the board's room, applies incoming events to local state, and reloads
 * after a reconnect so events missed while offline are not lost.
 */
export default function useBoardRealtime(boardId, { setBoard, setTasks, reload, onRemoved }) {
  const [online, setOnline] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    const mine = (handler) => (payload) => payload.boardId === boardId && handler(payload);
    let firstJoin = true;

    const join = () => {
      setConnected(true);
      socket.emit('board:join', boardId, () => {
        if (!firstJoin) reload();
        firstJoin = false;
      });
    };

    const bumpComments = (taskId, delta) => setTasks((ts) =>
      ts.map((t) => (t._id === taskId ? { ...t, commentCount: Math.max(0, (t.commentCount || 0) + delta) } : t)));

    const handlers = {
      connect: join,
      disconnect: () => setConnected(false),
      presence: mine(({ users }) => setOnline(users)),

      'task:created': mine(({ task }) => setTasks((ts) => upsert(ts, task))),
      'task:updated': mine(({ task }) => setTasks((ts) => upsert(ts, task))),
      'task:deleted': mine(({ taskId }) => setTasks((ts) => ts.filter((t) => t._id !== taskId))),
      'task:moved': mine(({ task, order }) => {
        const updates = new Map(order.map((o) => [String(o._id), o]));
        setTasks((ts) =>
          upsert(ts, task).map((t) => (updates.has(t._id) ? { ...t, ...updates.get(t._id), _id: t._id } : t))
        );
      }),

      'comment:created': mine(({ taskId }) => bumpComments(taskId, 1)),
      'comment:deleted': mine(({ taskId }) => bumpComments(taskId, -1)),

      'column:created': mine(({ column }) =>
        setBoard((b) => (b.columns.some((c) => c._id === column._id) ? b : { ...b, columns: [...b.columns, column] }))),
      'column:updated': mine(({ column }) =>
        setBoard((b) => ({ ...b, columns: b.columns.map((c) => (c._id === column._id ? column : c)) }))),
      'column:deleted': mine(({ columnId }) =>
        setBoard((b) => ({ ...b, columns: b.columns.filter((c) => c._id !== columnId) }))),

      'board:updated': mine(({ board, unassigned }) => {
        setBoard(board);
        if (unassigned) {
          setTasks((ts) => ts.map((t) => (t.assignee?._id === unassigned ? { ...t, assignee: null } : t)));
        }
      }),
      'board:deleted': mine(() => onRemoved('This board was deleted.')),
      'board:removed': mine(() => onRemoved('You were removed from this board.')),
    };

    Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));
    if (socket.connected) join();

    return () => {
      Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
      socket.emit('board:leave', boardId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  return { online, connected };
}
