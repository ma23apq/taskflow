import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import useSlowHint from '../hooks/useSlowHint';

describe('useSlowHint', () => {
  afterEach(() => vi.useRealTimers());

  it('turns on only after the delay, and resets when done', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ active }) => useSlowHint(active, 1000), { initialProps: { active: true } });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
  });
});

describe('API origin', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  it('strips trailing slashes from VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', 'https://taskflow-api.onrender.com/ ');
    const { API_ORIGIN } = await import('../config');
    expect(API_ORIGIN).toBe('https://taskflow-api.onrender.com');
  });

  it('sends API requests to the configured origin', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/');
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({}) });
    vi.stubGlobal('fetch', fetch);
    const { api } = await import('../api');
    await api.listBoards();
    expect(fetch.mock.calls[0][0]).toBe('https://api.example.com/api/boards');
    vi.unstubAllGlobals();
  });
});

describe('login while the server wakes up', () => {
  it('explains the delay if logging in takes a while', async () => {
    vi.resetModules();
    vi.doMock('../context/AuthContext', () => ({ useAuth: () => ({ login: () => new Promise(() => {}) }) }));
    vi.doMock('../hooks/useSlowHint', async (orig) => ({ ...(await orig()), default: (active) => active }));
    const { default: AuthPage } = await import('../pages/AuthPage');
    render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('status')).toHaveTextContent(/waking up/i);
    vi.doUnmock('../context/AuthContext');
    vi.doUnmock('../hooks/useSlowHint');
  });
});
