import { Worker } from 'bullmq';
import { MatchingEventType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { QUEUE_NAMES, getBullConnection } from '../queues/connection.js';
import { GroupRescueJobData } from '../queues/groupRescue.queue.js';
import { enqueueNotificationJob } from '../queues/notification.queue.js';
import { getRescuePlan } from '../services/rescueService.js';
import { publishRealtimeEvent } from '../sockets/emitter.js';

export async function processGroupRescue(data: GroupRescueJobData): Promise<{ saved: boolean }> {
  const session = await prisma.matchingSession.findUnique({
    where: { id: data.sessionId },
    include: {
      campus: true,
      participants: true,
    },
  });

  if (!session) {
    return { saved: false };
  }

  const rescue = await getRescuePlan(session.slug);

  await prisma.rescuePlan.upsert({
    where: { sessionId: session.id },
    create: {
      sessionId: session.id,
      compatibleGroups: rescue.compatibleGroups as unknown as Prisma.InputJsonValue,
      alternativeRestaurants: rescue.alternativeRestaurants as unknown as Prisma.InputJsonValue,
      nearbyCampusDemand: rescue.nearbyCampusDemand as unknown as Prisma.InputJsonValue,
      individualFallback: rescue.individualOrderFallback as unknown as Prisma.InputJsonValue,
    },
    update: {
      compatibleGroups: rescue.compatibleGroups as unknown as Prisma.InputJsonValue,
      alternativeRestaurants: rescue.alternativeRestaurants as unknown as Prisma.InputJsonValue,
      nearbyCampusDemand: rescue.nearbyCampusDemand as unknown as Prisma.InputJsonValue,
      individualFallback: rescue.individualOrderFallback as unknown as Prisma.InputJsonValue,
    },
  });

  await prisma.matchingHistory.create({
    data: {
      sessionId: session.id,
      eventType: MatchingEventType.RESCUE_TRIGGERED,
      details: {
        compatibleGroupCount: rescue.compatibleGroups.length,
        alternativeCount: rescue.alternativeRestaurants.length,
        source: 'bullmq-group-rescue-worker',
      },
    },
  });

  publishRealtimeEvent({
    event: 'group:rescue_started',
    payload: rescue,
    sessionSlug: session.slug,
    campusSlug: session.campus.slug,
  });
  publishRealtimeEvent({
    event: 'session:rescue',
    payload: rescue,
    sessionSlug: session.slug,
    campusSlug: session.campus.slug,
  });

  if (rescue.alternativeRestaurants.length > 0) {
    publishRealtimeEvent({
      event: 'group:alternatives_found',
      payload: {
        sessionSlug: session.slug,
        alternatives: rescue.alternativeRestaurants,
      },
      sessionSlug: session.slug,
      campusSlug: session.campus.slug,
    });
  }

  await enqueueNotificationJob({
    dedupeKey: `rescue-${session.id}`,
    type: 'RESCUE_INITIATED',
    title: 'Smart Group Rescue Ready',
    message: `Found ${rescue.compatibleGroups.length} compatible squad(s) and ${rescue.alternativeRestaurants.length} restaurant alternative(s).`,
    sessionId: session.id,
    sessionSlug: session.slug,
    campusSlug: session.campus.slug,
    userIds: session.participants.map((p) => p.userId),
  });

  logger.info(
    {
      sessionSlug: session.slug,
      compatibleGroups: rescue.compatibleGroups.length,
      alternatives: rescue.alternativeRestaurants.length,
    },
    'Smart Group Rescue plan computed and saved'
  );

  return { saved: true };
}

export function createGroupRescueWorker(): Worker<GroupRescueJobData> {
  const worker = new Worker<GroupRescueJobData>(
    QUEUE_NAMES.GROUP_RESCUE,
    async (job) => processGroupRescue(job.data),
    { connection: getBullConnection(), concurrency: 4 }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'group-rescue worker job failed');
  });

  return worker;
}
