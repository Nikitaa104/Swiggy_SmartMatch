import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { isRedisAvailable } from '../config/redis.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../middleware/auth.js';

let io: SocketIOServer | null = null;

export function getIO(): SocketIOServer | null {
  return io;
}

export async function initSocketIO(httpServer: HttpServer): Promise<SocketIOServer> {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  if (isRedisAvailable()) {
    try {
      const pubClient = new Redis(env.REDIS_URL);
      const subClient = pubClient.duplicate();
      io.adapter(createAdapter(pubClient, subClient));
      logger.info('Socket.IO Redis adapter enabled');
    } catch (err) {
      logger.warn({ err }, 'Failed to attach Socket.IO Redis adapter; using in-memory adapter');
    }
  }

  io.use((socket, next) => {
    let token = socket.handshake.auth?.token as string | undefined;
    if (!token && typeof socket.handshake.headers.cookie === 'string') {
      for (const part of socket.handshake.headers.cookie.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        if (part.slice(0, idx).trim() === AUTH_COOKIE_NAME) {
          token = decodeURIComponent(part.slice(idx + 1).trim());
          break;
        }
      }
    }
    if (token) {
      try {
        const user = verifyAuthToken(token);
        socket.data.user = user;
      } catch {
        // Allow anonymous read-only socket connection for public campus feed
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    const authUser = socket.data.user as { userId?: string } | undefined;
    logger.debug({ socketId: socket.id, userId: authUser?.userId }, 'Socket connected');

    if (authUser?.userId) {
      socket.join(`user:${authUser.userId}`);
    }

    socket.on('campus:subscribe', (campusSlug: string) => {
      if (typeof campusSlug === 'string' && campusSlug.length > 0) {
        socket.join(`campus:${campusSlug}`);
      }
    });

    socket.on('campus:unsubscribe', (campusSlug: string) => {
      if (typeof campusSlug === 'string' && campusSlug.length > 0) {
        socket.leave(`campus:${campusSlug}`);
      }
    });

    socket.on('session:subscribe', (sessionSlug: string) => {
      if (typeof sessionSlug === 'string' && sessionSlug.length > 0) {
        socket.join(`session:${sessionSlug}`);
      }
    });

    socket.on('session:unsubscribe', (sessionSlug: string) => {
      if (typeof sessionSlug === 'string' && sessionSlug.length > 0) {
        socket.leave(`session:${sessionSlug}`);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug({ socketId: socket.id, reason }, 'Socket disconnected');
    });
  });

  return io;
}

export function emitToCampus(campusSlug: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(`campus:${campusSlug}`).emit(event, payload);
  io.emit(event, payload);
}

export function emitToSession(sessionSlug: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(`session:${sessionSlug}`).emit(event, payload);
}
