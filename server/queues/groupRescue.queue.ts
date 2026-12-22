import { Queue } from 'bullmq';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES, getBullConnection } from './connection.js';
import { logger } from '../config/logger.js';

export interface GroupRescueJobData {
  sessionId: string;
  sessionSlug: string;
  campusSlug: string;
}

let queue: Queue<GroupRescueJobData> | null = null;

export function getGroupRescueQueue(): Queue<GroupRescueJobData> {
  if (!queue) {
    queue = new Queue<GroupRescueJobData>(QUEUE_NAMES.GROUP_RESCUE, {
      connection: getBullConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
  }
  return queue;
}

export async function enqueueGroupRescueJob(data: GroupRescueJobData): Promise<void> {
  try {
    const q = getGroupRescueQueue();
    await q.add('rescue-session', data, {
      jobId: `rescue-${data.sessionId}`,
    });
    logger.debug({ sessionSlug: data.sessionSlug }, 'Enqueued group-rescue job');
  } catch (err) {
    logger.warn({ err, sessionSlug: data.sessionSlug }, 'Failed to enqueue group-rescue job');
  }
}
