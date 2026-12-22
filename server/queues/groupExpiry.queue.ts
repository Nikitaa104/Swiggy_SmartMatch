import { Queue } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES, getBullConnection } from './connection.js';
import { logger } from '../config/logger.js';

export interface GroupExpiryJobData {
  sessionId: string;
  sessionSlug: string;
  campusSlug: string;
  expectedVersion?: number;
}

let queue: Queue<GroupExpiryJobData> | null = null;

export function getGroupExpiryQueue(): Queue<GroupExpiryJobData> {
  if (!queue) {
    queue = new Queue<GroupExpiryJobData>(QUEUE_NAMES.GROUP_EXPIRY, {
      connection: getBullConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return queue;
}

/**
 * Schedules a delayed BullMQ expiration job using a stable jobId for deduplication.
 */
export async function scheduleGroupExpiryJob(
  data: GroupExpiryJobData,
  delayMs: number
): Promise<void> {
  try {
    const q = getGroupExpiryQueue();
    const safeDelay = Math.max(0, delayMs);
    const jobId = `expiry-${data.sessionId}`;

    // Remove stale delayed job if timer was extended
    const existing = await q.getJob(jobId);
    if (existing) {
      await existing.remove().catch(() => {});
    }

    await q.add('expire-session', data, {
      jobId,
      delay: safeDelay,
    });

    logger.debug({ sessionSlug: data.sessionSlug, delayMs: safeDelay }, 'Scheduled group-expiry job');
  } catch (err) {
    logger.warn({ err, sessionSlug: data.sessionSlug }, 'Failed to schedule group-expiry job');
  }
}

export async function cancelGroupExpiryJob(sessionId: string): Promise<void> {
  try {
    const q = getGroupExpiryQueue();
    const existing = await q.getJob(`expiry-${sessionId}`);
    if (existing) {
      await existing.remove();
    }
  } catch (err) {
    logger.warn({ err, sessionId }, 'Failed to cancel group-expiry job');
  }
}
