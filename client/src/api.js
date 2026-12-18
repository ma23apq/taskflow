import { currentSocketId } from './socket';
import { API_ORIGIN } from './config';

const BASE = `${API_ORIGIN}/api`;
const TOKEN_KEY = 'taskflow_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const socketId = currentSocketId();
  if (socketId) headers['X-Socket-Id'] = socketId;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('auth:logout'));
    throw new ApiError(res.status, data.error?.message || 'Request failed', data.error?.details);
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),

  listBoards: () => request('/boards'),
  createBoard: (body) => request('/boards', { method: 'POST', body }),
  getBoard: (id) => request(`/boards/${id}`),
  updateBoard: (id, body) => request(`/boards/${id}`, { method: 'PATCH', body }),
  deleteBoard: (id) => request(`/boards/${id}`, { method: 'DELETE' }),

  addColumn: (id, title) => request(`/boards/${id}/columns`, { method: 'POST', body: { title } }),
  renameColumn: (id, colId, title) => request(`/boards/${id}/columns/${colId}`, { method: 'PATCH', body: { title } }),
  deleteColumn: (id, colId) => request(`/boards/${id}/columns/${colId}`, { method: 'DELETE' }),

  addMember: (id, email) => request(`/boards/${id}/members`, { method: 'POST', body: { email } }),
  removeMember: (id, userId) => request(`/boards/${id}/members/${userId}`, { method: 'DELETE' }),

  createTask: (boardId, body) => request(`/boards/${boardId}/tasks`, { method: 'POST', body }),
  updateTask: (boardId, taskId, body) => request(`/boards/${boardId}/tasks/${taskId}`, { method: 'PATCH', body }),
  moveTask: (boardId, taskId, body) => request(`/boards/${boardId}/tasks/${taskId}/move`, { method: 'PATCH', body }),
  deleteTask: (boardId, taskId) => request(`/boards/${boardId}/tasks/${taskId}`, { method: 'DELETE' }),

  listComments: (boardId, taskId) => request(`/boards/${boardId}/tasks/${taskId}/comments`),
  addComment: (boardId, taskId, body) =>
    request(`/boards/${boardId}/tasks/${taskId}/comments`, { method: 'POST', body: { body } }),
  updateComment: (boardId, taskId, id, body) =>
    request(`/boards/${boardId}/tasks/${taskId}/comments/${id}`, { method: 'PATCH', body: { body } }),
  deleteComment: (boardId, taskId, id) =>
    request(`/boards/${boardId}/tasks/${taskId}/comments/${id}`, { method: 'DELETE' }),
};
