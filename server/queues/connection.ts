import { ConnectionOptions } from 'bullmq';
import { env } from '../config/env.js';

export const QUEUE_NAMES = {
  GROUP_EXPIRY: 'group-expiry',
  GROUP_RESCUE: 'group-rescue',
  NOTIFICATIONS: 'notifications',
  RESTAURANT_SYNC: 'restaurant-sync',
  ORDER_PROCESSING: 'order-processing',
} as const;

export function getBullConnection(): ConnectionOptions {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname || '127.0.0.1',
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 1000,
  },
  removeOnComplete: {
    age: 3600,
    count: 500,
  },
  removeOnFail: {
    age: 86400,
  },
};
