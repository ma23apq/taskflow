import { vi } from 'vitest';

export const me = { _id: 'u1', id: 'u1', name: 'Ada Lovelace', email: 'ada@test.dev' };
export const teammate = { _id: 'u2', id: 'u2', name: 'Grace Hopper', email: 'grace@test.dev' };

export const board = {
  _id: 'b1',
  title: 'Launch',
  description: 'Ship it',
  owner: me,
  members: [teammate],
  columns: [
    { _id: 'c1', title: 'To Do' },
    { _id: 'c2', title: 'In Progress' },
    { _id: 'c3', title: 'Done' },
  ],
};

export const tasks = [
  { _id: 't1', column: 'c1', order: 0, title: 'Write docs', priority: 'low', labels: ['docs'], assignee: me },
  { _id: 't2', column: 'c1', order: 1, title: 'Fix login bug', priority: 'high', labels: ['bug'], assignee: teammate },
  { _id: 't3', column: 'c2', order: 0, title: 'Build API', priority: 'medium', labels: [] },
];

// Minimal stand-in for a Socket.IO client: tests trigger server events with `fire`.
export function createFakeSocket() {
  const listeners = {};
  return {
    connected: true,
    id: 'sock-1',
    on: (event, fn) => { (listeners[event] ||= new Set()).add(fn); },
    off: (event, fn) => listeners[event]?.delete(fn),
    emit: vi.fn((event, _arg, ack) => { if (typeof ack === 'function') ack({ ok: true }); }),
    fire: (event, payload) => listeners[event]?.forEach((fn) => fn(payload)),
    listenerCount: (event) => listeners[event]?.size || 0,
  };
}
