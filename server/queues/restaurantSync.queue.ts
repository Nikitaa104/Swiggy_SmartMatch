import { Queue } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES, getBullConnection } from './connection.js';
import { logger } from '../config/logger.js';

export interface RestaurantSyncJobData {
  restaurantSlug?: string; // if omitted, syncs all active restaurants
  forceRefresh?: boolean;
}

let queue: Queue<RestaurantSyncJobData> | null = null;

export function getRestaurantSyncQueue(): Queue<RestaurantSyncJobData> {
  if (!queue) {
    queue = new Queue<RestaurantSyncJobData>(QUEUE_NAMES.RESTAURANT_SYNC, {
      connection: getBullConnection(),
      defaultJobOptions: {
        ...DEFAULT_JOB_OPTIONS,
        attempts: 2,
      },
    });
  }
  return queue;
}

export async function enqueueRestaurantSyncJob(data: RestaurantSyncJobData = {}): Promise<void> {
  try {
    const q = getRestaurantSyncQueue();
    const bucket = Math.floor(Date.now() / 60000); // rate-limit dedupe per minute
    const jobId = `sync-${data.restaurantSlug || 'all'}-${bucket}`;
    await q.add('sync-restaurant', data, { jobId });
  } catch (err) {
    logger.warn({ err }, 'Failed to enqueue restaurant-sync job');
  }
}
