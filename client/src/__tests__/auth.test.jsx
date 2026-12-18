import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { me } from '../test/fixtures';

const api = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), me: vi.fn(), listBoards: vi.fn() }));
vi.mock('../api', async (orig) => ({ ...(await orig()), api }));
vi.mock('../socket', () => ({ disconnectSocket: vi.fn(), getSocket: vi.fn(), currentSocketId: () => undefined }));

const { default: App } = await import('../App');
const { AuthProvider } = await import('../context/AuthContext');

const renderApp = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>
  );

describe('authentication flow', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.listBoards.mockResolvedValue({ boards: [] });
  });

  it('redirects guests from protected pages to login', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('logs in, stores the token, and shows the dashboard', async () => {
    api.login.mockResolvedValue({ user: me, token: 'jwt-1' });
    renderApp('/login');

    await userEvent.type(screen.getByLabelText('Email'), 'ada@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(api.login).toHaveBeenCalledWith({ email: 'ada@test.dev', password: 'password123' });
    expect(await screen.findByRole('heading', { name: /hi ada/i })).toBeInTheDocument();
    expect(localStorage.getItem('taskflow_token')).toBe('jwt-1');
  });

  it('shows server errors on failed login', async () => {
    api.login.mockRejectedValue(new Error('Invalid email or password'));
    renderApp('/login');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(localStorage.getItem('taskflow_token')).toBeNull();
  });

  it('registers with a name field', async () => {
    api.register.mockResolvedValue({ user: me, token: 'jwt-2' });
    renderApp('/register');
    await userEvent.type(screen.getByLabelText('Name'), 'Ada Lovelace');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(api.register).toHaveBeenCalledWith({ name: 'Ada Lovelace', email: 'ada@test.dev', password: 'password123' });
    expect(await screen.findByRole('heading', { name: /hi ada/i })).toBeInTheDocument();
  });

  it('restores a saved session and logs out', async () => {
    localStorage.setItem('taskflow_token', 'saved');
    api.me.mockResolvedValue({ user: me });
    renderApp('/');
    expect(await screen.findByRole('heading', { name: /hi ada/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(localStorage.getItem('taskflow_token')).toBeNull();
  });
});
