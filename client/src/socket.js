import { io } from 'socket.io-client';
import { tokenStore } from './api';
import { API_ORIGIN } from './config';

let socket = null;

// One shared connection per logged-in session, authenticated with the JWT.
export function getSocket() {
  if (!socket) {
    socket = io(API_ORIGIN || undefined, {
      auth: (cb) => cb({ token: tokenStore.get() }),
      transports: ['websocket'],
    });
  }
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

// Lets the API skip echoing a change back to the tab that made it.
export const currentSocketId = () => socket?.id;
