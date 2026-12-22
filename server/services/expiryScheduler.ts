import { MatchingEventType, SessionStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { cacheDelete } from '../config/redis.js';
import { emitToCampus, emitToSession } from '../sockets/index.js';
import { mapSessionToFoodDrop } from '../utils/mappers.js';
import { getRescuePlan } from './rescueService.js';

let intervalHandle: NodeJS.Timeout | null = null;
let isRunningTick = false;

/**
 * Authoritative server-side expiry & state transition loop.
 * Never relies on client timers to expire or confirm groups.
 */
async function checkExpiredSessions(): Promise<void> {
  if (isRunningTick) return;
  isRunningTick = true;

  try {
    const now = new Date();
    const expiredCandidates = await prisma.matchingSession.findMany({
      where: {
        expiresAt: { lte: now },
        status: {
          in: [
            SessionStatus.MATCHING_LIVE,
            SessionStatus.ALMOST_THERE,
            SessionStatus.FINDING_ALTERNATIVES,
          ],
        },
      },
      include: {
        restaurant: true,
        campus: true,
        participants: { include: { user: true } },
      },
    });

    for (const session of expiredCandidates) {
      const updated = await prisma.$transaction(async (tx) => {
        const res = await tx.matchingSession.updateMany({
          where: {
            id: session.id,
            version: session.version,
          },
          data: {
            status: SessionStatus.MATCHING_FAILED,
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

      if (!updated) continue;

      await Promise.all([
        cacheDelete('smartmatch:sessions:active'),
        cacheDelete(`smartmatch:session:${updated.slug}`),
      ]);

      const mapped = mapSessionToFoodDrop(updated);
      emitToSession(updated.slug, 'session:expired', mapped);
      emitToCampus(updated.campus.slug, 'session:expired', mapped);

      try {
        const rescue = await getRescuePlan(updated.slug);
        emitToSession(updated.slug, 'session:rescue', rescue);
        emitToCampus(updated.campus.slug, 'session:rescue', rescue);
      } catch (err) {
        logger.warn({ err, sessionSlug: updated.slug }, 'Failed to emit rescue plan on expiry');
      }

      logger.info({ sessionSlug: updated.slug }, 'Session expired authoritatively on server');
    }
  } catch (err) {
    logger.error({ err }, 'Error in expiryScheduler tick');
  } finally {
    isRunningTick = false;
  }
}

export function startExpiryScheduler(intervalMs = 3000): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    void checkExpiredSessions();
  }, intervalMs);
  logger.info({ intervalMs }, 'Server-side expiry scheduler started');
}

export function stopExpiryScheduler(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
