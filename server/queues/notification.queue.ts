import { Queue } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES, getBullConnection } from './connection.js';
import { logger } from '../config/logger.js';

export type NotificationType =
  | 'GROUP_ALMOST_FULL'
  | 'GROUP_CONFIRMED'
  | 'GROUP_EXPIRED'
  | 'RESCUE_INITIATED'
  | 'ALTERNATIVES_AVAILABLE'
  | 'ORDER_STATUS_CHANGED';

export interface NotificationJobData {
  dedupeKey: string;
  type: NotificationType;
  title: string;
  message: string;
  sessionId?: string;
  sessionSlug?: string;
  campusSlug?: string;
  userIds?: string[];
  payload?: Record<string, unknown>;
}

let queue: Queue<NotificationJobData> | null = null;

export function getNotificationQueue(): Queue<NotificationJobData> {
  if (!queue) {
    queue = new Queue<NotificationJobData>(QUEUE_NAMES.NOTIFICATIONS, {
      connection: getBullConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return queue;
}

export async function enqueueNotificationJob(data: NotificationJobData): Promise<void> {
  try {
    const q = getNotificationQueue();
    await q.add('deliver-notification', data, {
      jobId: `notif-${data.dedupeKey}`,
    });
  } catch (err) {
    logger.warn({ err, dedupeKey: data.dedupeKey }, 'Failed to enqueue notification job');
  }
}
