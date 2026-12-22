import { Worker } from 'bullmq';
import { MatchingEventType, SessionStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { cacheDelete } from '../config/redis.js';
import { logger } from '../config/logger.js';
import { QUEUE_NAMES, getBullConnection } from '../queues/connection.js';
import { GroupExpiryJobData } from '../queues/groupExpiry.queue.js';
import { enqueueGroupRescueJob } from '../queues/groupRescue.queue.js';
import { enqueueNotificationJob } from '../queues/notification.queue.js';
import { mapSessionToFoodDrop } from '../utils/mappers.js';
import { publishRealtimeEvent } from '../sockets/emitter.js';

export async function processGroupExpiry(data: GroupExpiryJobData): Promise<{ outcome: string }> {
  const session = await prisma.matchingSession.findUnique({
    where: { id: data.sessionId },
    include: {
      restaurant: true,
      campus: true,
      participants: { include: { user: true } },
    },
  });

  if (!session) {
    return { outcome: 'not_found' };
  }

  // Idempotent guard: never expire a confirmed, already expired, or cancelled session
  if (
    session.status === SessionStatus.GROUP_CONFIRMED ||
    session.status === SessionStatus.CONFIRMING ||
    session.status === SessionStatus.EXPIRED ||
    session.status === SessionStatus.MATCHING_FAILED ||
    session.status === SessionStatus.CANCELLED
  ) {
    logger.info(
      { sessionSlug: session.slug, status: session.status },
      'Skipping group-expiry job because session is already in terminal/confirming state'
    );
    return { outcome: `skipped_${session.status.toLowerCase()}` };
  }

  // Guard: if timer was extended after this job was scheduled
  if (session.expiresAt.getTime() > Date.now() + 500) {
    logger.info(
      { sessionSlug: session.slug, expiresAt: session.expiresAt },
      'Skipping group-expiry job because session timer was extended'
    );
    return { outcome: 'skipped_extended' };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.matchingSession.updateMany({
      where: {
        id: session.id,
        version: session.version,
        status: {
          in: [
            SessionStatus.MATCHING_LIVE,
            SessionStatus.ALMOST_THERE,
            SessionStatus.FINDING_ALTERNATIVES,
          ],
        },
      },
      data: {
        status: SessionStatus.EXPIRED,
        version: { increment: 1 },
      },
    });

    if (res.count === 0) return null;

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        eventType: MatchingEventType.SESSION_EXPIRED,
        details: {
          finalParticipants: session.currentParticipants,
          requiredParticipants: session.requiredParticipants,
          source: 'bullmq-group-expiry-worker',
        },
      },
    });

    return tx.matchingSession.findUnique({
      where: { id: session.id },
      include: {
        restaurant: true,
        campus: true,
        participants: { include: { user: true } },
      },
    });
  });

  if (!updated) {
    return { outcome: 'concurrent_skip' };
  }

  await Promise.all([
    cacheDelete('smartmatch:sessions:active'),
    cacheDelete(`smartmatch:session:${updated.slug}`),
  ]);

  const mapped = mapSessionToFoodDrop(updated);
  publishRealtimeEvent({
    event: 'group:expired',
    payload: mapped,
    sessionSlug: updated.slug,
    campusSlug: updated.campus.slug,
  });
  publishRealtimeEvent({
    event: 'session:expired',
    payload: mapped,
    sessionSlug: updated.slug,
    campusSlug: updated.campus.slug,
  });

  await enqueueGroupRescueJob({
    sessionId: updated.id,
    sessionSlug: updated.slug,
    campusSlug: updated.campus.slug,
  });

  const participantUserIds = updated.participants.map((p) => p.userId);
  await enqueueNotificationJob({
    dedupeKey: `expired-${updated.id}-${updated.version}`,
    type: 'GROUP_EXPIRED',
    title: `${updated.title} expired`,
    message: 'Countdown ended with zero charges. Smart Group Rescue is finding backup options.',
    sessionId: updated.id,
    sessionSlug: updated.slug,
    campusSlug: updated.campus.slug,
    userIds: participantUserIds,
  });

  logger.info({ sessionSlug: updated.slug }, 'Group expired via BullMQ worker & rescue triggered');
  return { outcome: 'expired' };
}

export function createGroupExpiryWorker(): Worker<GroupExpiryJobData> {
  const worker = new Worker<GroupExpiryJobData>(
    QUEUE_NAMES.GROUP_EXPIRY,
    async (job) => processGroupExpiry(job.data),
    { connection: getBullConnection(), concurrency: 5 }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'group-expiry worker job failed');
  });

  return worker;
}
