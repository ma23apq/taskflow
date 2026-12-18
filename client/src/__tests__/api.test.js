import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../socket', () => ({ currentSocketId: () => 'sock-42' }));
const { api, ApiError, tokenStore } = await import('../api');

function mockFetch(status, body) {
  const fetch = vi.fn().mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('api client', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('sends the JWT and socket id with JSON bodies', async () => {
    tokenStore.set('jwt-123');
    const fetch = mockFetch(201, { board: { _id: 'b1' } });

    const res = await api.createBoard({ title: 'New' });

    expect(res).toEqual({ board: { _id: 'b1' } });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/boards');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ title: 'New' }));
    expect(init.headers).toMatchObject({ Authorization: 'Bearer jwt-123', 'X-Socket-Id': 'sock-42' });
  });

  it('omits Authorization when logged out', async () => {
    const fetch = mockFetch(200, { boards: [] });
    await api.listBoards();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('returns null for 204 responses', async () => {
    mockFetch(204);
    await expect(api.deleteTask('b1', 't1')).resolves.toBeNull();
  });

  it('throws ApiError with the server message and details', async () => {
    mockFetch(400, { error: { message: 'Validation failed', details: [{ field: 'title', message: 'Required' }] } });
    const err = await api.createTask('b1', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe('Validation failed');
    expect(err.details[0].field).toBe('title');
  });

  it('broadcasts a logout event on 401', async () => {
    mockFetch(401, { error: { message: 'Invalid or expired token' } });
    const onLogout = vi.fn();
    window.addEventListener('auth:logout', onLogout);
    await expect(api.me()).rejects.toThrow('Invalid or expired token');
    expect(onLogout).toHaveBeenCalledOnce();
    window.removeEventListener('auth:logout', onLogout);
  });
});
