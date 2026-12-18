import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { board, createFakeSocket, me, tasks } from '../test/fixtures';

let socket;
const api = vi.hoisted(() => ({
  getBoard: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), deleteTask: vi.fn(),
  listComments: vi.fn(), addComment: vi.fn(),
  addColumn: vi.fn(), renameColumn: vi.fn(), deleteColumn: vi.fn(), addMember: vi.fn(), removeMember: vi.fn(), deleteBoard: vi.fn(),
}));
vi.mock('../api', async (orig) => ({ ...(await orig()), api }));
vi.mock('../socket', () => ({ getSocket: () => socket, currentSocketId: () => 'sock-1' }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: me }) }));

const { default: BoardPage } = await import('../pages/BoardPage');

async function renderBoard() {
  render(
    <MemoryRouter initialEntries={['/boards/b1']}>
      <Routes>
        <Route path="/boards/:id" element={<BoardPage />} />
        <Route path="/" element={<h1>Dashboard</h1>} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Launch' });
}

const column = (title) => screen.getByRole('heading', { name: title }).closest('.column');
const titlesIn = (title) => within(column(title)).queryAllByText(/./, { selector: '.task-title' }).map((n) => n.textContent);

describe('BoardPage', () => {
  beforeEach(() => {
    socket = createFakeSocket();
    Object.values(api).forEach((fn) => fn.mockReset());
    api.getBoard.mockResolvedValue({ board: structuredClone(board), tasks: structuredClone(tasks) });
    api.listComments.mockResolvedValue({ comments: [] });
  });

  it('renders columns with their tasks in order', async () => {
    await renderBoard();
    expect(titlesIn('To Do')).toEqual(['Write docs', 'Fix login bug']);
    expect(titlesIn('In Progress')).toEqual(['Build API']);
    expect(titlesIn('Done')).toEqual([]);
  });

  it('filters by search text, priority and "my tasks"', async () => {
    await renderBoard();
    await userEvent.type(screen.getByPlaceholderText('Search tasks…'), 'bug');
    expect(titlesIn('To Do')).toEqual(['Fix login bug']);

    await userEvent.clear(screen.getByPlaceholderText('Search tasks…'));
    await userEvent.selectOptions(screen.getByDisplayValue('All priorities'), 'medium');
    expect(titlesIn('To Do')).toEqual([]);
    expect(titlesIn('In Progress')).toEqual(['Build API']);

    await userEvent.selectOptions(screen.getByDisplayValue('Medium'), '');
    await userEvent.click(screen.getByLabelText('My tasks'));
    expect(titlesIn('To Do')).toEqual(['Write docs']);
    expect(titlesIn('In Progress')).toEqual([]);
  });

  it('creates a task through the modal', async () => {
    api.createTask.mockResolvedValue({ task: { _id: 't9', column: 'c3', order: 0, title: 'Release', priority: 'medium', labels: [] } });
    await renderBoard();

    await userEvent.click(within(column('Done')).getByRole('button', { name: '+ Add task' }));
    await userEvent.type(screen.getByLabelText('Title'), 'Release');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(api.createTask).toHaveBeenCalledWith('b1', expect.objectContaining({ title: 'Release', column: 'c3' }));
    expect(await within(column('Done')).findByText('Release')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'New task' })).not.toBeInTheDocument();
  });

  it('moves a task optimistically and rolls back if the server refuses', async () => {
    let reject;
    api.moveTask.mockReturnValue(new Promise((_, r) => { reject = r; }));
    await renderBoard();

    const card = screen.getByRole('button', { name: /write docs/i });
    const done = column('Done').querySelector('.column-body');
    const dataTransfer = { effectAllowed: '' };
    act(() => { card.dispatchEvent(Object.assign(new Event('dragstart', { bubbles: true }), { dataTransfer })); });
    act(() => { done.dispatchEvent(Object.assign(new Event('dragover', { bubbles: true, cancelable: true }), { clientY: 0 })); });
    act(() => { done.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true })); });

    expect(titlesIn('Done')).toEqual(['Write docs']);
    expect(api.moveTask).toHaveBeenCalledWith('b1', 't1', { column: 'c3', order: 0 });

    await act(async () => reject(new Error('Network down')));
    expect(titlesIn('Done')).toEqual([]);
    expect(titlesIn('To Do')).toEqual(['Write docs', 'Fix login bug']);
    expect(screen.getByText('Network down')).toBeInTheDocument();
  });

  it('shows live changes and presence from other users', async () => {
    await renderBoard();
    act(() => {
      socket.fire('presence', { boardId: 'b1', users: [{ id: 'u1', name: 'Ada' }, { id: 'u2', name: 'Grace' }] });
      socket.fire('task:created', { boardId: 'b1', task: { _id: 't8', column: 'c2', order: 1, title: 'From Grace', priority: 'low', labels: [] } });
      socket.fire('column:updated', { boardId: 'b1', column: { _id: 'c3', title: 'Shipped' } });
    });

    expect(screen.getByTitle('Grace is viewing')).toBeInTheDocument();
    expect(screen.getByTitle('Ada (you) is viewing')).toBeInTheDocument();
    expect(titlesIn('In Progress')).toEqual(['Build API', 'From Grace']);
    expect(screen.getByRole('heading', { name: 'Shipped' })).toBeInTheDocument();
  });

  it('leaves the board when access is removed', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    await renderBoard();
    act(() => socket.fire('board:removed', { boardId: 'b1' }));
    expect(window.alert).toHaveBeenCalledWith('You were removed from this board.');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('lets the owner invite and remove members', async () => {
    const withSam = { ...board, members: [...board.members, { _id: 'u3', name: 'Sam', email: 'sam@test.dev' }] };
    api.addMember.mockResolvedValue({ board: withSam });
    api.removeMember.mockResolvedValue({ board });
    await renderBoard();

    await userEvent.click(screen.getByRole('button', { name: '👥 2' }));
    await userEvent.type(screen.getByPlaceholderText(/invite by email/i), 'sam@test.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect(api.addMember).toHaveBeenCalledWith('b1', 'sam@test.dev');
    expect(await screen.findByText('sam@test.dev')).toBeInTheDocument();

    const samRow = screen.getByText('sam@test.dev').closest('li');
    await userEvent.click(within(samRow).getByRole('button'));
    expect(api.removeMember).toHaveBeenCalledWith('b1', 'u3');
    expect(screen.queryByText('sam@test.dev')).not.toBeInTheDocument();
  });

  it('shows why a member could not be invited', async () => {
    api.addMember.mockRejectedValue(new Error('No user with that email'));
    await renderBoard();
    await userEvent.click(screen.getByRole('button', { name: '👥 2' }));
    await userEvent.type(screen.getByPlaceholderText(/invite by email/i), 'ghost@test.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect(await screen.findByText('No user with that email')).toBeInTheDocument();
  });

  it('deletes the board after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    api.deleteBoard.mockResolvedValue(null);
    await renderBoard();

    await userEvent.click(screen.getByRole('button', { name: 'Delete board' }));
    expect(api.deleteBoard).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete board' }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('edits a task and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.updateTask.mockImplementation((_b, _t, body) => Promise.resolve({ task: { ...tasks[2], ...body } }));
    api.deleteTask.mockResolvedValue(null);
    await renderBoard();

    await userEvent.click(screen.getByRole('button', { name: /build api/i }));
    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.type(screen.getByLabelText('Title'), 'Build REST API');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Build REST API')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /build rest api/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(api.deleteTask).toHaveBeenCalledWith('b1', 't3');
    expect(titlesIn('In Progress')).toEqual([]);
  });

  it('updates the comment badge when comments are added here or by teammates', async () => {
    api.addComment.mockResolvedValue({ comment: { _id: 'k1', body: 'On it', author: me, createdAt: new Date().toISOString() } });
    await renderBoard();
    const card = () => screen.getByRole('button', { name: /build api/i });
    expect(within(card()).queryByTitle(/comment/)).not.toBeInTheDocument();

    await userEvent.click(card());
    await userEvent.type(await screen.findByLabelText('Write a comment'), 'On it');
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(await screen.findByText('On it')).toBeInTheDocument();
    expect(within(card()).getByTitle('1 comment')).toHaveTextContent('💬 1');

    act(() => socket.fire('comment:created', { boardId: 'b1', taskId: 't3', comment: { _id: 'k2', body: 'From Grace', author: { _id: 'u2', name: 'Grace' }, createdAt: new Date().toISOString() } }));
    expect(within(card()).getByTitle('2 comments')).toBeInTheDocument();
    act(() => socket.fire('comment:deleted', { boardId: 'b1', taskId: 't3', commentId: 'k1' }));
    expect(within(card()).getByTitle('1 comment')).toBeInTheDocument();
  });
});
