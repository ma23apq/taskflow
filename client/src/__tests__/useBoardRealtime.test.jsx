import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { board as boardFixture, createFakeSocket, tasks as taskFixture } from '../test/fixtures';

let socket;
vi.mock('../socket', () => ({ getSocket: () => socket }));
const { default: useBoardRealtime, upsert } = await import('../hooks/useBoardRealtime');

function setup(overrides = {}) {
  const reload = vi.fn();
  const onRemoved = vi.fn();
  const hook = renderHook(() => {
    const [board, setBoard] = useState(boardFixture);
    const [tasks, setTasks] = useState(taskFixture);
    const live = useBoardRealtime('b1', { setBoard, setTasks, reload, onRemoved, ...overrides });
    return { board, tasks, ...live };
  });
  const fire = (event, payload) => act(() => socket.fire(event, { boardId: 'b1', ...payload }));
  return { ...hook, fire, reload, onRemoved };
}

describe('upsert', () => {
  it('replaces by _id or appends', () => {
    const list = [{ _id: 'a', v: 1 }];
    expect(upsert(list, { _id: 'a', v: 2 })).toEqual([{ _id: 'a', v: 2 }]);
    expect(upsert(list, { _id: 'b' })).toHaveLength(2);
  });
});

describe('useBoardRealtime', () => {
  beforeEach(() => { socket = createFakeSocket(); });

  it('joins the board room and leaves on unmount', () => {
    const { unmount, result } = setup();
    expect(socket.emit).toHaveBeenCalledWith('board:join', 'b1', expect.any(Function));
    expect(result.current.connected).toBe(true);

    unmount();
    expect(socket.emit).toHaveBeenCalledWith('board:leave', 'b1');
    expect(socket.listenerCount('task:created')).toBe(0);
  });

  it('applies task events and ignores other boards', () => {
    const { result, fire } = setup();
    fire('task:created', { task: { _id: 't9', column: 'c3', order: 0, title: 'New' } });
    fire('task:updated', { task: { ...taskFixture[0], title: 'Renamed' } });
    fire('task:deleted', { taskId: 't2' });
    act(() => socket.fire('task:deleted', { boardId: 'other', taskId: 't1' }));

    expect(result.current.tasks.map((t) => t.title)).toEqual(['Renamed', 'Build API', 'New']);
  });

  it('applies the column order sent with task:moved', () => {
    const { result, fire } = setup();
    fire('task:moved', {
      task: { ...taskFixture[0], column: 'c2', order: 0 },
      order: [{ _id: 't1', column: 'c2', order: 0 }, { _id: 't3', column: 'c2', order: 1 }],
    });
    const inProgress = result.current.tasks.filter((t) => t.column === 'c2').sort((a, b) => a.order - b.order);
    expect(inProgress.map((t) => t._id)).toEqual(['t1', 't3']);
  });

  it('applies column and member changes', () => {
    const { result, fire } = setup();
    fire('column:created', { column: { _id: 'c4', title: 'QA' } });
    fire('column:created', { column: { _id: 'c4', title: 'QA' } }); // duplicates are ignored
    fire('column:updated', { column: { _id: 'c1', title: 'Backlog' } });
    fire('column:deleted', { columnId: 'c3' });
    expect(result.current.board.columns.map((c) => c.title)).toEqual(['Backlog', 'In Progress', 'QA']);

    fire('board:updated', { board: { ...boardFixture, members: [] }, unassigned: 'u2' });
    expect(result.current.board.members).toEqual([]);
    expect(result.current.tasks.find((t) => t._id === 't2').assignee).toBeNull();
  });

  it('tracks presence and connection state, and reloads after reconnecting', () => {
    const { result, fire, reload } = setup();
    fire('presence', { users: [{ id: 'u1', name: 'Ada' }, { id: 'u2', name: 'Grace' }] });
    expect(result.current.online).toHaveLength(2);

    act(() => socket.fire('disconnect'));
    expect(result.current.connected).toBe(false);
    expect(reload).not.toHaveBeenCalled();

    act(() => socket.fire('connect'));
    expect(result.current.connected).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('notifies when the board is deleted or access is removed', () => {
    const { fire, onRemoved } = setup();
    fire('board:deleted', {});
    fire('board:removed', {});
    expect(onRemoved.mock.calls).toEqual([['This board was deleted.'], ['You were removed from this board.']]);
  });

  it('keeps comment counts in sync', () => {
    const { result, fire } = setup();
    fire('comment:created', { taskId: 't1', comment: {} });
    fire('comment:created', { taskId: 't1', comment: {} });
    fire('comment:deleted', { taskId: 't1', commentId: 'x' });
    fire('comment:deleted', { taskId: 't2', commentId: 'y' }); // never below zero
    expect(result.current.tasks.find((t) => t._id === 't1').commentCount).toBe(1);
    expect(result.current.tasks.find((t) => t._id === 't2').commentCount).toBe(0);
  });
});
