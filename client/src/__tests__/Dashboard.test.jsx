import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { me, teammate } from '../test/fixtures';

const api = vi.hoisted(() => ({ listBoards: vi.fn(), createBoard: vi.fn() }));
vi.mock('../api', async (orig) => ({ ...(await orig()), api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: me }) }));
const { default: Dashboard } = await import('../pages/Dashboard');

const renderDashboard = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

describe('Dashboard', () => {
  beforeEach(() => {
    api.listBoards.mockResolvedValue({
      boards: [
        { _id: 'b1', title: 'Mine', owner: me, taskCount: 1 },
        { _id: 'b2', title: 'Theirs', owner: teammate, taskCount: 3, description: 'Shared work' },
      ],
    });
  });

  it('lists boards with ownership and task counts', async () => {
    renderDashboard();
    expect(await screen.findByRole('link', { name: /mine/i })).toHaveAttribute('href', '/boards/b1');
    expect(screen.getByText('1 task')).toBeInTheDocument();
    expect(screen.getByText('Owner')).toBeInTheDocument();
    expect(screen.getByText('3 tasks')).toBeInTheDocument();
    expect(screen.getByText('Shared by Grace Hopper')).toBeInTheDocument();
  });

  it('creates a board and puts it first', async () => {
    api.createBoard.mockResolvedValue({ board: { _id: 'b3', title: 'Fresh', owner: me } });
    renderDashboard();
    await screen.findByText('Mine');

    await userEvent.click(screen.getByRole('button', { name: 'Create board' })); // blank title is ignored
    expect(api.createBoard).not.toHaveBeenCalled();

    await userEvent.type(screen.getByPlaceholderText('New board title…'), 'Fresh');
    await userEvent.click(screen.getByRole('button', { name: 'Create board' }));
    expect(api.createBoard).toHaveBeenCalledWith({ title: 'Fresh' });
    const links = await screen.findAllByRole('link');
    expect(links[0]).toHaveTextContent('Fresh');
    expect(screen.getByPlaceholderText('New board title…')).toHaveValue('');
  });

  it('shows load errors', async () => {
    api.listBoards.mockRejectedValue(new Error('Server unavailable'));
    renderDashboard();
    expect(await screen.findByText('Server unavailable')).toBeInTheDocument();
  });
});
