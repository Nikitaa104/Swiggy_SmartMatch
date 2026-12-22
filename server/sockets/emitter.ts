import { Emitter } from '@socket.io/redis-emitter';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getIO } from './index.js';

let emitter: Emitter | null = null;
let emitterRedis: Redis | null = null;

export function getSocketEmitter(): Emitter | null {
  if (emitter) return emitter;
  try {
    emitterRedis = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 200, 1000)),
    });
    emitterRedis.on('error', (err) => {
      logger.warn({ err: err.message }, 'Socket emitter Redis error');
    });
    emitter = new Emitter(emitterRedis);
    return emitter;
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize Socket.IO Redis emitter');
    return null;
  }
}

export async function closeSocketEmitter(): Promise<void> {
  if (emitterRedis) {
    try {
      await emitterRedis.quit();
    } catch {
      emitterRedis.disconnect();
    }
    emitterRedis = null;
    emitter = null;
  }
}

/**
 * Publishes an event to a specific session room and campus room.
 * Works both inside the Express process (via getIO()) and inside standalone BullMQ worker processes (via @socket.io/redis-emitter).
 */
export function publishRealtimeEvent(params: {
  event: string;
  payload: unknown;
  sessionSlug?: string;
  campusSlug?: string;
  userId?: string;
}): void {
  const io = getIO();
  if (io) {
    if (params.sessionSlug) {
      io.to(`session:${params.sessionSlug}`).emit(params.event, params.payload);
    }
    if (params.campusSlug) {
      io.to(`campus:${params.campusSlug}`).emit(params.event, params.payload);
    }
    if (params.userId) {
      io.to(`user:${params.userId}`).emit(params.event, params.payload);
    }
    return;
  }

  const redisEmitter = getSocketEmitter();
  if (!redisEmitter) return;

  if (params.sessionSlug) {
    redisEmitter.to(`session:${params.sessionSlug}`).emit(params.event, params.payload);
  }
  if (params.campusSlug) {
    redisEmitter.to(`campus:${params.campusSlug}`).emit(params.event, params.payload);
  }
  if (params.userId) {
    redisEmitter.to(`user:${params.userId}`).emit(params.event, params.payload);
  }
}
