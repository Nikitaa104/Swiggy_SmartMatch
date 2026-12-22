import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient: Redis | null = null;
let redisAvailable = false;

export function getRedisClient(): Redis | null {
  return redisAvailable ? redisClient : null;
}

export function isRedisAvailable(): boolean {
  return redisAvailable;
}

export async function initRedis(): Promise<Redis | null> {
  if (redisClient) return redisAvailable ? redisClient : null;

  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    retryStrategy(times) {
      if (times > 3) {
        logger.warn('Redis unreachable after 3 retries; running with PostgreSQL-only fallback');
        return null;
      }
      return Math.min(times * 200, 1000);
    },
  });

  client.on('ready', () => {
    redisAvailable = true;
    logger.info('Redis connected and ready');
  });

  client.on('error', (err) => {
    redisAvailable = false;
    logger.warn({ err: err.message }, 'Redis connection error');
  });

  client.on('close', () => {
    redisAvailable = false;
  });

  redisClient = client;

  try {
    await client.ping();
    redisAvailable = true;
    return client;
  } catch {
    redisAvailable = false;
    return null;
  }
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
    redisAvailable = false;
  }
}

// Helper cache wrappers (PostgreSQL remains source of truth)
export async function cacheSetJson(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    logger.warn({ err, key }, 'Redis cacheSetJson failed');
  }
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (err) {
    logger.warn({ err, key }, 'Redis cacheGetJson failed');
    return null;
  }
}

export async function cacheDelete(key: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.del(key);
  } catch (err) {
    logger.warn({ err, key }, 'Redis cacheDelete failed');
  }
}
