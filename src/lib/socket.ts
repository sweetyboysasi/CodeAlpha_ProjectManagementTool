import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from './api';

let socketInstance: Socket | null = null;

export function connectSocket(): Socket {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  const token = getAuthToken();
  socketInstance = io({
    path: '/socket.io',
    withCredentials: true,
    auth: token ? { token } : undefined,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1200,
  });

  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getSocket(): Socket | null {
  return socketInstance;
}
