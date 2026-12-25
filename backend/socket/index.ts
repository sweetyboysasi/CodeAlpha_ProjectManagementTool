import type { Server as HttpServer } from 'http';
import { Server as SocketServer, type Socket } from 'socket.io';
import { env } from '../config/env';
import { hashSessionToken } from '../middleware/auth';
import { repository } from '../store/repository';
import { canAccessProject } from '../utils/metrics';

interface AuthedSocket extends Socket {
  data: {
    userId: string;
    userName: string;
  };
}

let ioInstance: SocketServer | null = null;
const onlineUsers = new Map<string, Set<string>>();

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function initSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.length > 0) {
          return callback(null, env.corsOrigins.includes(origin));
        }
        return callback(null, true);
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token.trim()
          : '';
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const rawToken = authToken || cookies[env.sessionCookieName] || '';
      if (!rawToken) {
        next(new Error('Authentication required'));
        return;
      }

      const tokenHash = hashSessionToken(rawToken);
      const session = await repository.findSessionByTokenHash(tokenHash);
      if (!session) {
        next(new Error('Invalid session'));
        return;
      }

      const user = await repository.findUserById(session.userId);
      if (!user) {
        next(new Error('Account not found'));
        return;
      }

      (socket as AuthedSocket).data = {
        userId: user.id,
        userName: user.name,
      };
      next();
    } catch {
      next(new Error('Socket authentication error'));
    }
  });

  io.on('connection', async (rawSocket) => {
    const socket = rawSocket as AuthedSocket;
    const { userId } = socket.data;

    // Personal room for notifications and account updates
    socket.join(`user:${userId}`);

    // Join rooms for every accessible project
    try {
      const projects = await repository.listProjectsForUser(userId);
      for (const project of projects) {
        socket.join(`project:${project.id}`);
      }
    } catch {
      // ignore initial join error
    }

    // Presence tracking
    let sockets = onlineUsers.get(userId);
    if (!sockets) {
      sockets = new Set<string>();
      onlineUsers.set(userId, sockets);
    }
    sockets.add(socket.id);
    io.emit('presence:updated', { onlineUserIds: Array.from(onlineUsers.keys()) });

    socket.on('project:join', async (projectId: unknown) => {
      if (typeof projectId !== 'string' || !projectId) return;
      const project = await repository.findProjectById(projectId);
      if (project && canAccessProject(project, userId)) {
        socket.join(`project:${project.id}`);
      }
    });

    socket.on('project:leave', (projectId: unknown) => {
      if (typeof projectId !== 'string' || !projectId) return;
      socket.leave(`project:${projectId}`);
    });

    socket.on('disconnect', () => {
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      io.emit('presence:updated', { onlineUserIds: Array.from(onlineUsers.keys()) });
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketServer | null {
  return ioInstance;
}

export function getOnlineUserIds(): string[] {
  return Array.from(onlineUsers.keys());
}

export function emitToProject(projectId: string, event: string, payload: unknown): void {
  ioInstance?.to(`project:${projectId}`).emit(event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function emitToUsers(userIds: string[], event: string, payload: unknown): void {
  const unique = new Set(userIds);
  for (const id of unique) {
    emitToUser(id, event, payload);
  }
}
