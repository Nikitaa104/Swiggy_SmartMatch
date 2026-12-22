import { MatchingEventType, ParticipantStatus, SessionStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { getRestaurantAlternatives } from './alternativesService.js';
import { computeCompatibilityScore } from './matchingService.js';
import { findNearbySessions, isValidCoordinates } from './geospatialService.js';
import { mapSessionToFoodDrop } from '../utils/mappers.js';
import { emitToCampus, emitToSession } from '../sockets/index.js';

export async function getRescuePlan(sessionSlug: string, userId?: string) {
  const session = await prisma.matchingSession.findUnique({
    where: { slug: sessionSlug },
    include: {
      restaurant: true,
      campus: true,
      participants: { include: { user: true } },
    },
  });

  if (!session) {
    throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
  }

  // 1. Find geographically compatible active groups via PostGIS ST_DWithin + ST_Distance
  const sessLat = session.latitude !== null ? Number(session.latitude) : Number(session.campus.latitude);
  const sessLng = session.longitude !== null ? Number(session.longitude) : Number(session.campus.longitude);

  const nearbyGeoRows = isValidCoordinates(sessLat, sessLng)
    ? await findNearbySessions({
        latitude: sessLat,
        longitude: sessLng,
        radiusMeters: 3000,
        excludeSessionId: session.id,
        limit: 15,
      })
    : [];

  const distanceById = new Map(nearbyGeoRows.map((r) => [r.id, r.distanceMeters]));
  const nearbyIds = nearbyGeoRows.map((r) => r.id);

  const activeSessions = await prisma.matchingSession.findMany({
    where: {
      id: nearbyIds.length > 0 ? { in: nearbyIds } : { not: session.id },
      status: { in: [SessionStatus.MATCHING_LIVE, SessionStatus.ALMOST_THERE] },
      expiresAt: { gt: new Date() },
    },
    include: {
      restaurant: true,
      campus: true,
      participants: { include: { user: true } },
    },
  });

  const compatibleGroups = activeSessions
    .map((candidate) => {
      const mapped = mapSessionToFoodDrop(candidate, userId);
      const distanceMeters = distanceById.get(candidate.id);
      const breakdown = computeCompatibilityScore(
        {
          restaurantSlug: candidate.restaurant.slug,
          primaryCategory: candidate.restaurant.primaryCategory,
          campusSlug: candidate.campus.slug,
          institution: candidate.campus.institution,
          hostelZone: candidate.hostelZone,
          budgetCap: Number(candidate.budgetCap),
          deliveryMinutes: candidate.restaurant.deliveryMinutes,
          remainingSeconds: mapped.remainingSeconds,
          currentParticipants: mapped.currentParticipants,
          requiredParticipants: candidate.requiredParticipants,
          distanceMeters,
        },
        {
          preferredRestaurantSlug: session.restaurant.slug,
          preferredCategory: session.restaurant.primaryCategory,
          campusSlug: session.campus.slug,
          institution: session.campus.institution,
          hostelZone: session.hostelZone,
          budgetCap: Number(session.budgetCap),
          maxDistanceMeters: 3000,
        }
      );
      return {
        drop: mapped,
        eligible: breakdown.eligible,
        distanceMeters,
        compatibilityScore: breakdown.score,
        reasons: breakdown.reasons,
      };
    })
    .filter(
      (entry) =>
        entry.eligible && entry.drop.currentParticipants < entry.drop.requiredParticipants
    )
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
    .slice(0, 3);

  // 2. Alternative restaurants
  const alternativeRestaurants = await getRestaurantAlternatives(session.restaurant.slug, {
    campusSlug: session.campus.slug,
    maxBudget: Number(session.budgetCap),
  });

  // 3. Nearby campus demand (other zones in same institution)
  const nearbyCampusDemand = await prisma.campus.findMany({
    where: {
      institution: session.campus.institution,
      id: { not: session.campusId },
    },
    orderBy: { activeStudentsCount: 'desc' },
    take: 3,
  });

  return {
    sessionSlug: session.slug,
    status: session.status,
    message:
      "Your food squad couldn't complete the group. Zero charges applied — choose your preferred backup option.",
    compatibleGroups,
    alternativeRestaurants,
    nearbyCampusDemand: nearbyCampusDemand.map((c) => ({
      campusId: c.slug,
      label: c.label,
      zone: c.zone,
      activeDropsCount: c.activeDropsCount,
      activeStudentsCount: c.activeStudentsCount,
    })),
    individualOrderFallback: {
      restaurantId: session.restaurant.slug,
      restaurantName: session.restaurant.name,
      deliveryFeeSolo: Number(session.deliveryFeeSolo),
      estimatedDeliveryMinutes: session.restaurant.deliveryMinutes,
    },
    cancellationPolicy: {
      fee: 0,
      note: 'Cancel anytime without being charged. No holding fee.',
    },
  };
}

export async function cancelWithoutCharge(userId: string, sessionSlug: string) {
  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.matchingSession.findUnique({
      where: { slug: sessionSlug },
      include: { campus: true, participants: true },
    });
    if (!session) {
      throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
    }

    const participant = session.participants.find((p) => p.userId === userId);
    if (participant) {
      await tx.groupParticipant.update({
        where: { id: participant.id },
        data: { status: ParticipantStatus.RESCUED },
      });
    }

    const remainingActive = session.participants.filter(
      (p) =>
        p.userId !== userId &&
        (p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED)
    ).length;

    await tx.matchingSession.update({
      where: { id: session.id },
      data: {
        currentParticipants: remainingActive,
        version: { increment: 1 },
      },
    });

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        userId,
        eventType: MatchingEventType.RESCUE_TRIGGERED,
        details: { action: 'CANCEL_WITHOUT_CHARGE', feeCharged: 0 },
      },
    });

    return session;
  });

  emitToSession(result.slug, 'session:updated', { sessionSlug: result.slug });
  emitToCampus(result.campus.slug, 'session:updated', { sessionSlug: result.slug });

  return {
    cancelled: true,
    feeCharged: 0,
    message: 'Left session with zero cancellation fee.',
  };
}
