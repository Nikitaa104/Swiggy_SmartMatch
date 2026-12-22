import { Worker } from 'bullmq';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { QUEUE_NAMES, getBullConnection } from '../queues/connection.js';
import { NotificationJobData } from '../queues/notification.queue.js';
import { publishRealtimeEvent } from '../sockets/emitter.js';

export async function processNotification(data: NotificationJobData): Promise<{ delivered: number }> {
  const userIds = data.userIds && data.userIds.length > 0 ? data.userIds : [null];
  let delivered = 0;

  for (const userId of userIds) {
    await prisma.inAppNotification.create({
      data: {
        userId,
        sessionId: data.sessionId ?? null,
        type: data.type,
        title: data.title,
        message: data.message,
        payload: (data.payload ?? {}) as Prisma.InputJsonValue,
      },
    });
    delivered += 1;

    if (userId) {
      publishRealtimeEvent({
        event: 'notification:new',
        payload: {
          type: data.type,
          title: data.title,
          message: data.message,
          sessionSlug: data.sessionSlug,
        },
        userId,
      });
    }
  }

  if (data.sessionSlug || data.campusSlug) {
    publishRealtimeEvent({
      event: 'notification:broadcast',
      payload: {
        type: data.type,
        title: data.title,
        message: data.message,
        sessionSlug: data.sessionSlug,
      },
      sessionSlug: data.sessionSlug,
      campusSlug: data.campusSlug,
    });
  }

  logger.debug({ type: data.type, delivered }, 'Notification job processed');
  return { delivered };
}

export function createNotificationWorker(): Worker<NotificationJobData> {
  const worker = new Worker<NotificationJobData>(
    QUEUE_NAMES.NOTIFICATIONS,
    async (job) => processNotification(job.data),
    { connection: getBullConnection(), concurrency: 8 }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'notifications worker job failed');
  });

  return worker;
}
