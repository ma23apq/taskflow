import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeSocket, me, teammate } from '../test/fixtures';

let socket;
const api = vi.hoisted(() => ({ listComments: vi.fn(), addComment: vi.fn(), updateComment: vi.fn(), deleteComment: vi.fn() }));
vi.mock('../api', async (orig) => ({ ...(await orig()), api }));
vi.mock('../socket', () => ({ getSocket: () => socket }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: me }) }));
const { default: Comments } = await import('../components/Comments');

const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const mine = { _id: 'k1', body: 'My note', author: me, createdAt: ago(5) };
const theirs = { _id: 'k2', body: 'Their note', author: teammate, createdAt: ago(1), editedAt: ago(0) };

function setup(props = {}) {
  const onCountChange = vi.fn();
  render(<Comments boardId="b1" taskId="t1" isBoardOwner={false} onCountChange={onCountChange} {...props} />);
  return { onCountChange };
}
const item = (text) => screen.getByText(text).closest('li');

describe('Comments', () => {
  beforeEach(() => {
    socket = createFakeSocket();
    Object.values(api).forEach((fn) => fn.mockReset());
    api.listComments.mockResolvedValue({ comments: [mine, theirs] });
  });

  it('loads the thread with authors, times and edit marks', async () => {
    setup();
    expect(await screen.findByText('My note')).toBeInTheDocument();
    expect(api.listComments).toHaveBeenCalledWith('b1', 't1');
    expect(within(item('My note')).getByText('5 minutes ago')).toBeInTheDocument();
    expect(within(item('Their note')).getByText('Grace Hopper')).toBeInTheDocument();
    expect(within(item('Their note')).getByText('(edited)')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: /comments/i })).getByText('2')).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    api.listComments.mockResolvedValue({ comments: [] });
    setup();
    expect(await screen.findByText(/no comments yet/i)).toBeInTheDocument();
  });

  it('posts a comment with the button or Ctrl+Enter', async () => {
    api.addComment
      .mockResolvedValueOnce({ comment: { _id: 'k3', body: 'First', author: me, createdAt: ago(0) } })
      .mockResolvedValueOnce({ comment: { _id: 'k4', body: 'Second', author: me, createdAt: ago(0) } });
    const { onCountChange } = setup();
    await screen.findByText('My note');
    const box = screen.getByLabelText('Write a comment');
    expect(screen.getByRole('button', { name: 'Comment' })).toBeDisabled();

    await userEvent.type(box, '  First  ');
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(api.addComment).toHaveBeenLastCalledWith('b1', 't1', 'First');
    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(box).toHaveValue('');

    await userEvent.type(box, 'Second{Control>}{Enter}{/Control}');
    expect(await screen.findByText('Second')).toBeInTheDocument();
    expect(onCountChange).toHaveBeenCalledTimes(2);
    expect(onCountChange).toHaveBeenCalledWith(1);
  });

  it('only offers edit and delete on your own comments', async () => {
    setup();
    await screen.findByText('My note');
    expect(within(item('My note')).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(within(item('My note')).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(within(item('Their note')).queryByRole('button')).not.toBeInTheDocument();
  });

  it("lets the board owner delete anyone's comment, but not edit it", async () => {
    setup({ isBoardOwner: true });
    await screen.findByText('Their note');
    expect(within(item('Their note')).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(within(item('Their note')).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('edits a comment inline', async () => {
    api.updateComment.mockResolvedValue({ comment: { ...mine, body: 'Updated', editedAt: ago(0) } });
    setup();
    await screen.findByText('My note');
    await userEvent.click(within(item('My note')).getByRole('button', { name: 'Edit' }));
    const box = screen.getByLabelText('Edit comment');
    await userEvent.clear(box);
    await userEvent.type(box, 'Updated');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.updateComment).toHaveBeenCalledWith('b1', 't1', 'k1', 'Updated');
    expect(await screen.findByText('Updated')).toBeInTheDocument();
    expect(within(item('Updated')).getByText('(edited)')).toBeInTheDocument();
  });

  it('deletes after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    api.deleteComment.mockResolvedValue(null);
    const { onCountChange } = setup();
    await screen.findByText('My note');
    await userEvent.click(within(item('My note')).getByRole('button', { name: 'Delete' }));
    expect(api.deleteComment).not.toHaveBeenCalled();
    await userEvent.click(within(item('My note')).getByRole('button', { name: 'Delete' }));
    expect(api.deleteComment).toHaveBeenCalledWith('b1', 't1', 'k1');
    expect(await screen.findByText('Their note')).toBeInTheDocument();
    expect(screen.queryByText('My note')).not.toBeInTheDocument();
    expect(onCountChange).toHaveBeenCalledWith(-1);
  });

  it('shows server errors', async () => {
    api.addComment.mockRejectedValue(Object.assign(new Error('Validation failed'), { details: [{ message: 'Comment cannot be empty' }] }));
    setup();
    await screen.findByText('My note');
    await userEvent.type(screen.getByLabelText('Write a comment'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(await screen.findByText('Comment cannot be empty')).toBeInTheDocument();
  });

  it("applies teammates' comments live, for this task only", async () => {
    setup();
    await screen.findByText('My note');
    const fire = (event, payload) => act(() => socket.fire(event, { boardId: 'b1', taskId: 't1', ...payload }));

    fire('comment:created', { comment: { _id: 'k9', body: 'Live!', author: teammate, createdAt: ago(0) } });
    fire('comment:updated', { comment: { ...theirs, body: 'Their note v2' } });
    fire('comment:deleted', { commentId: 'k1' });
    act(() => socket.fire('comment:created', { boardId: 'b1', taskId: 'other', comment: { _id: 'x', body: 'Elsewhere', author: teammate, createdAt: ago(0) } }));

    expect(screen.getByText('Live!')).toBeInTheDocument();
    expect(screen.getByText('Their note v2')).toBeInTheDocument();
    expect(screen.queryByText('My note')).not.toBeInTheDocument();
    expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();
  });

  it('stops listening when closed', async () => {
    const { unmount } = render(<Comments boardId="b1" taskId="t1" />);
    await screen.findByText('My note');
    expect(socket.listenerCount('comment:created')).toBe(1);
    unmount();
    expect(socket.listenerCount('comment:created')).toBe(0);
  });
});
