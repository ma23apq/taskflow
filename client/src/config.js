// Origin of the API in production, e.g. https://taskflow-api.onrender.com.
// Empty in development, where Vite proxies /api and /socket.io to the local server.
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
