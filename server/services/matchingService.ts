import {
  MatchingEventType,
  ParticipantStatus,
  Prisma,
  SessionStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { cacheDelete, cacheGetJson, cacheSetJson } from '../config/redis.js';
import { AppError } from '../middleware/errorHandler.js';
import { swiggyMcpAdapter } from '../adapters/swiggyMcpAdapter.js';
import { mapSessionToFoodDrop } from '../utils/mappers.js';
import { emitToCampus, emitToSession } from '../sockets/index.js';
import {
  calculateDistanceMeters,
  isValidCoordinates,
  syncSessionLocation,
} from './geospatialService.js';
import {
  cancelGroupExpiryJob,
  scheduleGroupExpiryJob,
} from '../queues/groupExpiry.queue.js';
import { enqueueNotificationJob } from '../queues/notification.queue.js';

const SESSIONS_LIST_CACHE_KEY = 'smartmatch:sessions:active';

export interface CompatibilityCriteria {
  preferredRestaurantSlug?: string;
  preferredCategory?: string;
  campusSlug?: string;
  institution?: string;
  hostelZone?: string;
  budgetCap?: number;
  maxDeliveryMinutes?: number;
  userLatitude?: number;
  userLongitude?: number;
  maxDistanceMeters?: number;
}

export interface CompatibilityBreakdown {
  eligible: boolean;
  ineligibleReason?: string;
  distanceMeters?: number;
  score: number;
  reasons: string[];
  factors: {
    restaurant: number;
    campus: number;
    deliveryZone: number;
    geographicalDistance: number;
    budget: number;
    deliveryTime: number;
    capacity: number;
  };
}

/**
 * Separates geographical/capacity eligibility filtering from deterministic weighted compatibility scoring (0 - 100).
 * Weights:
 * - Restaurant compatibility: 20
 * - Campus compatibility: 15
 * - Delivery-zone compatibility: 15
 * - Geographical distance: 15
 * - Budget compatibility: 15
 * - Delivery-time compatibility: 10
 * - Available group capacity: 10
 */
export function computeCompatibilityScore(
  session: {
    restaurantSlug: string;
    primaryCategory: string;
    campusSlug: string;
    institution: string;
    hostelZone: string;
    budgetCap: number;
    deliveryMinutes: number;
    remainingSeconds: number;
    currentParticipants: number;
    requiredParticipants: number;
    distanceMeters?: number | null;
  },
  criteria: CompatibilityCriteria
): CompatibilityBreakdown {
  const reasons: string[] = [];
  const maxDistance = criteria.maxDistanceMeters ?? 3000;

  // Eligibility gate 1: Geographical proximity
  if (
    session.distanceMeters !== undefined &&
    session.distanceMeters !== null &&
    session.distanceMeters > maxDistance
  ) {
    return {
      eligible: false,
      ineligibleReason: `Session is ${Math.round(session.distanceMeters)}m away (exceeds ${maxDistance}m radius)`,
      distanceMeters: session.distanceMeters,
      score: 0,
      reasons: [],
      factors: {
        restaurant: 0,
        campus: 0,
        deliveryZone: 0,
        geographicalDistance: 0,
        budget: 0,
        deliveryTime: 0,
        capacity: 0,
      },
    };
  }

  // 1. Restaurant compatibility (20)
  let restaurant = 0;
  if (criteria.preferredRestaurantSlug && session.restaurantSlug === criteria.preferredRestaurantSlug) {
    restaurant = 20;
    reasons.push('Exact restaurant match');
  } else if (
    criteria.preferredCategory &&
    session.primaryCategory.toLowerCase() === criteria.preferredCategory.toLowerCase()
  ) {
    restaurant = 13;
    reasons.push(`Same ${session.primaryCategory} craving`);
  } else {
    restaurant = 4;
  }

  // 2. Campus compatibility (15)
  let campus = 0;
  if (criteria.campusSlug && session.campusSlug === criteria.campusSlug) {
    campus = 15;
    reasons.push('Same campus drop point');
  } else if (criteria.institution && session.institution === criteria.institution) {
    campus = 9;
    reasons.push('Same institution');
  }

  // 3. Delivery-zone compatibility (15)
  let deliveryZone = 0;
  if (criteria.hostelZone && session.hostelZone.toLowerCase() === criteria.hostelZone.toLowerCase()) {
    deliveryZone = 15;
    reasons.push(`Same ${session.hostelZone} zone`);
  } else if (campus >= 9) {
    deliveryZone = 7;
  }

  // 4. Geographical distance (15)
  let geographicalDistance = 8;
  if (session.distanceMeters !== undefined && session.distanceMeters !== null) {
    if (session.distanceMeters <= 300) {
      geographicalDistance = 15;
      reasons.push(`${Math.round(session.distanceMeters)}m away`);
    } else if (session.distanceMeters <= 1000) {
      geographicalDistance = 12;
      reasons.push(`${Math.round(session.distanceMeters)}m away`);
    } else if (session.distanceMeters <= 2000) {
      geographicalDistance = 8;
    } else {
      geographicalDistance = 4;
    }
  } else if (campus === 15) {
    geographicalDistance = 15;
  }

  // 5. Budget compatibility (15)
  let budget = 10;
  if (criteria.budgetCap !== undefined) {
    const diff = session.budgetCap - criteria.budgetCap;
    if (diff <= 0) {
      budget = 15;
      reasons.push(`Fits within ₹${criteria.budgetCap} budget`);
    } else if (diff <= criteria.budgetCap * 0.2) {
      budget = 9;
    } else {
      budget = 3;
    }
  }

  // 6. Delivery-time compatibility (10)
  let deliveryTime = 0;
  const maxEta = criteria.maxDeliveryMinutes ?? 35;
  if (session.remainingSeconds > 60 && session.deliveryMinutes <= maxEta) {
    deliveryTime = 10;
  } else if (session.remainingSeconds > 0) {
    deliveryTime = 6;
  }

  // 7. Available group capacity (10)
  const spotsLeft = session.requiredParticipants - session.currentParticipants;
  let capacity = 0;
  if (spotsLeft === 1) {
    capacity = 10;
    reasons.push('Only 1 spot left to lock');
  } else if (spotsLeft > 1) {
    capacity = 8;
    reasons.push(`${spotsLeft} spots available`);
  }

  const score = Math.min(
    100,
    restaurant + campus + deliveryZone + geographicalDistance + budget + deliveryTime + capacity
  );

  return {
    eligible: true,
    distanceMeters: session.distanceMeters ?? undefined,
    score,
    reasons,
    factors: {
      restaurant,
      campus,
      deliveryZone,
      geographicalDistance,
      budget,
      deliveryTime,
      capacity,
    },
  };
}

const sessionInclude = {
  restaurant: true,
  campus: true,
  participants: {
    include: { user: true },
    orderBy: { joinedAt: 'asc' as const },
  },
} satisfies Prisma.MatchingSessionInclude;

export async function listSessions(
  filters: {
    campusId?: string;
    restaurantId?: string;
    status?: string;
    category?: string;
  },
  currentUserId?: string
) {
  const sessions = await prisma.matchingSession.findMany({
    where: {
      ...(filters.campusId ? { campus: { slug: filters.campusId } } : {}),
      ...(filters.restaurantId ? { restaurant: { slug: filters.restaurantId } } : {}),
      ...(filters.category && filters.category !== 'all'
        ? { restaurant: { primaryCategory: filters.category } }
        : {}),
    },
    include: sessionInclude,
    orderBy: [{ createdAt: 'desc' }],
  });

  const user = currentUserId
    ? await prisma.user.findUnique({
        where: { id: currentUserId },
        include: { campus: true },
      })
    : null;

  return Promise.all(
    sessions.map(async (s) => {
      const mapped = mapSessionToFoodDrop(s, currentUserId);
      const userLat = user?.campus ? Number(user.campus.latitude) : undefined;
      const userLng = user?.campus ? Number(user.campus.longitude) : undefined;
      const sessLat = s.latitude !== null ? Number(s.latitude) : Number(s.campus.latitude);
      const sessLng = s.longitude !== null ? Number(s.longitude) : Number(s.campus.longitude);

      const distanceMeters =
        isValidCoordinates(userLat, userLng) && isValidCoordinates(sessLat, sessLng)
          ? await calculateDistanceMeters(
              { latitude: userLat!, longitude: userLng! },
              { latitude: sessLat, longitude: sessLng }
            )
          : null;

      const compatibility = computeCompatibilityScore(
        {
          restaurantSlug: s.restaurant.slug,
          primaryCategory: s.restaurant.primaryCategory,
          campusSlug: s.campus.slug,
          institution: s.campus.institution,
          hostelZone: s.hostelZone,
          budgetCap: Number(s.budgetCap),
          deliveryMinutes: s.restaurant.deliveryMinutes,
          remainingSeconds: mapped.remainingSeconds,
          currentParticipants: mapped.currentParticipants,
          requiredParticipants: s.requiredParticipants,
          distanceMeters,
        },
        {
          campusSlug: filters.campusId ?? user?.campus?.slug,
          institution: user?.campus?.institution,
          hostelZone: user?.campus?.zone,
          budgetCap: user ? Number(user.preferredBudget) : undefined,
          preferredCategory: user?.favoriteCategories?.[0],
        }
      );

      return {
        ...mapped,
        distanceMeters: distanceMeters ?? undefined,
        eligible: compatibility.eligible,
        compatibilityScore: compatibility.score,
        compatibilityReasons: compatibility.reasons,
      };
    })
  );
}

export async function getSessionBySlug(slug: string, currentUserId?: string) {
  const cacheKey = `smartmatch:session:${slug}`;
  if (!currentUserId) {
    const cached = await cacheGetJson<ReturnType<typeof mapSessionToFoodDrop>>(cacheKey);
    if (cached) return cached;
  }

  const session = await prisma.matchingSession.findUnique({
    where: { slug },
    include: sessionInclude,
  });

  if (!session) {
    throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const mapped = mapSessionToFoodDrop(session, currentUserId);
  if (!currentUserId) {
    await cacheSetJson(cacheKey, mapped, 15);
  }
  return mapped;
}

export async function createSession(
  userId: string,
  payload: {
    title: string;
    restaurantId: string; // slug
    campusId?: string; // slug
    requiredParticipants: number;
    budgetCap: number;
    durationMinutes: number;
    note?: string;
  }
) {
  const availability = await swiggyMcpAdapter.checkRestaurantAvailability(payload.restaurantId);
  if (!availability.isAvailable) {
    throw new AppError('Selected restaurant is currently unavailable.', 409, 'RESTAURANT_UNAVAILABLE');
  }

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      include: { campus: true, cart: { include: { items: { include: { menuItem: true } }, restaurant: true } } },
    });
    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

    const restaurant = await tx.restaurant.findUnique({
      where: { slug: payload.restaurantId },
      include: { menuItems: { orderBy: { isBestseller: 'desc' } } },
    });
    if (!restaurant) throw new AppError('Restaurant not found.', 404, 'RESTAURANT_NOT_FOUND');

    const campus = payload.campusId
      ? await tx.campus.findUnique({ where: { slug: payload.campusId } })
      : user.campus;
    if (!campus) throw new AppError('Campus not found.', 404, 'CAMPUS_NOT_FOUND');

    const defaultMenuItem = restaurant.menuItems[0];
    const hasMatchingCart =
      user.cart && user.cart.restaurantId === restaurant.id && user.cart.items.length > 0;

    const orderSummary = hasMatchingCart
      ? user.cart!.items.map((i) => i.menuItem.name).join(', ')
      : defaultMenuItem?.name || 'Campus Combo';

    const itemTotal = hasMatchingCart
      ? user.cart!.items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0)
      : Number(defaultMenuItem?.price ?? 150);

    const durationSeconds = Math.max(60, payload.durationMinutes * 60);
    const expiresAt = new Date(Date.now() + durationSeconds * 1000);
    const slug = `drop-${restaurant.slug}-${Date.now().toString(36)}`;

    const session = await tx.matchingSession.create({
      data: {
        slug,
        title: payload.title.trim() || `${restaurant.name} Squad Drop`,
        restaurantId: restaurant.id,
        campusId: campus.id,
        hostelZone: campus.zone,
        creatorId: user.id,
        requiredParticipants: payload.requiredParticipants,
        currentParticipants: 1,
        status: SessionStatus.MATCHING_LIVE,
        expiresAt,
        initialSeconds: durationSeconds,
        benefitLabel: restaurant.offerHeadline,
        deliveryFeeSolo: 49,
        deliveryFeeGroup: 12,
        groupDiscountPercent: 18,
        budgetCap: payload.budgetCap,
        minCartValue: 120,
        note: payload.note ?? `Fresh ${restaurant.primaryCategory.toLowerCase()} heading to ${campus.zone}.`,
      },
    });

    await tx.groupParticipant.create({
      data: {
        sessionId: session.id,
        userId: user.id,
        status: ParticipantStatus.JOINED,
        orderSummary,
        itemTotal,
      },
    });

    // Ensure user has a cart for this restaurant if empty or different
    if (!hasMatchingCart && defaultMenuItem) {
      await tx.cart.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          restaurantId: restaurant.id,
          sessionId: session.id,
          items: {
            create: {
              menuItemId: defaultMenuItem.id,
              quantity: 1,
              unitPrice: defaultMenuItem.price,
            },
          },
        },
        update: {
          restaurantId: restaurant.id,
          sessionId: session.id,
          items: {
            deleteMany: {},
            create: {
              menuItemId: defaultMenuItem.id,
              quantity: 1,
              unitPrice: defaultMenuItem.price,
            },
          },
        },
      });
    } else if (user.cart) {
      await tx.cart.update({
        where: { id: user.cart.id },
        data: { sessionId: session.id },
      });
    }

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        userId: user.id,
        eventType: MatchingEventType.SESSION_CREATED,
        details: { title: session.title, restaurantSlug: restaurant.slug, campusSlug: campus.slug },
      },
    });

    return tx.matchingSession.findUniqueOrThrow({
      where: { id: session.id },
      include: sessionInclude,
    });
  });

  await Promise.all([
    syncSessionLocation(created.id, Number(created.campus.latitude), Number(created.campus.longitude)),
    cacheDelete(SESSIONS_LIST_CACHE_KEY),
    cacheDelete(`smartmatch:session:${created.slug}`),
  ]);

  const delayMs = Math.max(1000, created.expiresAt.getTime() - Date.now());
  await scheduleGroupExpiryJob(
    {
      sessionId: created.id,
      sessionSlug: created.slug,
      campusSlug: created.campus.slug,
      expectedVersion: created.version,
    },
    delayMs
  );

  const mapped = mapSessionToFoodDrop(created, userId);
  emitToCampus(created.campus.slug, 'session:created', mapped);
  emitToCampus(created.campus.slug, 'group:created', mapped);
  return mapped;
}

export async function joinSession(userId: string, sessionSlug: string) {
  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.matchingSession.findUnique({
      where: { slug: sessionSlug },
      include: {
        restaurant: { include: { menuItems: { orderBy: { isBestseller: 'desc' } } } },
        campus: true,
        participants: true,
      },
    });

    if (!session) {
      throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
    }

    if (
      session.status === SessionStatus.MATCHING_FAILED ||
      session.status === SessionStatus.CANCELLED
    ) {
      throw new AppError('This matching session has already ended.', 409, 'SESSION_ENDED');
    }

    if (session.expiresAt.getTime() <= Date.now() && session.status !== SessionStatus.GROUP_CONFIRMED) {
      throw new AppError('This matching session has expired.', 409, 'SESSION_EXPIRED');
    }

    const existingParticipant = session.participants.find((p) => p.userId === userId);
    if (
      existingParticipant &&
      (existingParticipant.status === ParticipantStatus.JOINED ||
        existingParticipant.status === ParticipantStatus.CONFIRMED)
    ) {
      throw new AppError('You are already part of this matching session.', 409, 'ALREADY_JOINED');
    }

    const activeCount = session.participants.filter(
      (p) => p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED
    ).length;

    if (activeCount >= session.requiredParticipants + 2) {
      throw new AppError('This squad is already at maximum capacity.', 409, 'SESSION_FULL');
    }

    const availability = await swiggyMcpAdapter.checkRestaurantAvailability(session.restaurant.slug);
    if (!availability.isAvailable) {
      throw new AppError('Restaurant is currently unavailable.', 409, 'RESTAURANT_UNAVAILABLE');
    }

    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      include: { cart: { include: { items: { include: { menuItem: true } } } } },
    });

    const defaultItem = session.restaurant.menuItems[0];
    const hasMatchingCart =
      user.cart && user.cart.restaurantId === session.restaurantId && user.cart.items.length > 0;

    const orderSummary = hasMatchingCart
      ? user.cart!.items.map((i) => i.menuItem.name).join(', ')
      : defaultItem?.name || 'Combo meal';

    const itemTotal = hasMatchingCart
      ? user.cart!.items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0)
      : Number(defaultItem?.price ?? session.minCartValue);

    if (existingParticipant) {
      await tx.groupParticipant.update({
        where: { id: existingParticipant.id },
        data: {
          status: ParticipantStatus.JOINED,
          orderSummary,
          itemTotal,
          joinedAt: new Date(),
          confirmedAt: null,
        },
      });
    } else {
      await tx.groupParticipant.create({
        data: {
          sessionId: session.id,
          userId,
          status: ParticipantStatus.JOINED,
          orderSummary,
          itemTotal,
        },
      });
    }

    if (!hasMatchingCart && defaultItem) {
      await tx.cart.upsert({
        where: { userId },
        create: {
          userId,
          restaurantId: session.restaurantId,
          sessionId: session.id,
          items: {
            create: {
              menuItemId: defaultItem.id,
              quantity: 1,
              unitPrice: defaultItem.price,
            },
          },
        },
        update: {
          restaurantId: session.restaurantId,
          sessionId: session.id,
          items: {
            deleteMany: {},
            create: {
              menuItemId: defaultItem.id,
              quantity: 1,
              unitPrice: defaultItem.price,
            },
          },
        },
      });
    } else if (user.cart) {
      await tx.cart.update({
        where: { id: user.cart.id },
        data: { sessionId: session.id },
      });
    }

    const nextCount = activeCount + 1;
    let nextStatus: SessionStatus = session.status;
    if (nextCount >= session.requiredParticipants) {
      nextStatus = SessionStatus.CONFIRMING;
    } else if (nextCount === session.requiredParticipants - 1) {
      nextStatus = SessionStatus.ALMOST_THERE;
    } else {
      nextStatus = SessionStatus.MATCHING_LIVE;
    }

    // Optimistic concurrency lock via version
    const updatedCount = await tx.matchingSession.updateMany({
      where: { id: session.id, version: session.version },
      data: {
        currentParticipants: nextCount,
        status: nextStatus,
        version: { increment: 1 },
      },
    });

    if (updatedCount.count === 0) {
      throw new AppError('Session state changed concurrently. Please retry.', 409, 'CONCURRENT_MODIFICATION');
    }

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        userId,
        eventType: MatchingEventType.USER_JOINED,
        details: { nextCount, nextStatus },
      },
    });

    if (nextStatus === SessionStatus.CONFIRMING && session.status !== SessionStatus.CONFIRMING) {
      await tx.matchingHistory.create({
        data: {
          sessionId: session.id,
          eventType: MatchingEventType.CONFIRMING_STARTED,
          details: { participantCount: nextCount },
        },
      });
    }

    return tx.matchingSession.findUniqueOrThrow({
      where: { id: session.id },
      include: sessionInclude,
    });
  });

  await Promise.all([
    cacheDelete(SESSIONS_LIST_CACHE_KEY),
    cacheDelete(`smartmatch:session:${result.slug}`),
  ]);

  const mapped = mapSessionToFoodDrop(result, userId);
  emitToSession(result.slug, 'session:updated', mapped);
  emitToCampus(result.campus.slug, 'session:updated', mapped);
  emitToSession(result.slug, 'group:joined', mapped);
  emitToCampus(result.campus.slug, 'group:updated', mapped);

  if (result.status === SessionStatus.ALMOST_THERE) {
    emitToSession(result.slug, 'group:almost_full', mapped);
    emitToCampus(result.campus.slug, 'group:almost_full', mapped);
    await enqueueNotificationJob({
      dedupeKey: `almost-full-${result.id}-${result.version}`,
      type: 'GROUP_ALMOST_FULL',
      title: `${result.title} is almost full!`,
      message: 'Only 1 spot left to lock in squad savings.',
      sessionId: result.id,
      sessionSlug: result.slug,
      campusSlug: result.campus.slug,
      userIds: result.participants.map((p) => p.userId),
    });
  }

  if (result.status === SessionStatus.CONFIRMING) {
    emitToSession(result.slug, 'session:confirming', mapped);
  }
  return mapped;
}

export async function leaveSession(userId: string, sessionSlug: string) {
  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.matchingSession.findUnique({
      where: { slug: sessionSlug },
      include: { participants: true, campus: true },
    });

    if (!session) {
      throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
    }

    const participant = session.participants.find(
      (p) =>
        p.userId === userId &&
        (p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED)
    );

    if (!participant) {
      throw new AppError('You are not an active participant in this session.', 400, 'NOT_IN_SESSION');
    }

    await tx.groupParticipant.update({
      where: { id: participant.id },
      data: { status: ParticipantStatus.LEFT },
    });

    const remainingActive = session.participants.filter(
      (p) =>
        p.userId !== userId &&
        (p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED)
    ).length;

    let nextStatus = session.status;
    if (session.expiresAt.getTime() <= Date.now()) {
      nextStatus = SessionStatus.MATCHING_FAILED;
    } else if (remainingActive >= session.requiredParticipants) {
      nextStatus = SessionStatus.CONFIRMING;
    } else if (remainingActive === session.requiredParticipants - 1) {
      nextStatus = SessionStatus.ALMOST_THERE;
    } else {
      nextStatus = SessionStatus.MATCHING_LIVE;
    }

    await tx.matchingSession.update({
      where: { id: session.id },
      data: {
        currentParticipants: remainingActive,
        status: nextStatus,
        version: { increment: 1 },
      },
    });

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        userId,
        eventType: MatchingEventType.USER_LEFT,
        details: { remainingActive, nextStatus },
      },
    });

    return tx.matchingSession.findUniqueOrThrow({
      where: { id: session.id },
      include: sessionInclude,
    });
  });

  await Promise.all([
    cacheDelete(SESSIONS_LIST_CACHE_KEY),
    cacheDelete(`smartmatch:session:${result.slug}`),
  ]);

  const mapped = mapSessionToFoodDrop(result, userId);
  emitToSession(result.slug, 'session:updated', mapped);
  emitToCampus(result.campus.slug, 'session:updated', mapped);
  return mapped;
}

export async function confirmParticipation(userId: string, sessionSlug: string) {
  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.matchingSession.findUnique({
      where: { slug: sessionSlug },
      include: { restaurant: true, campus: true, participants: true },
    });

    if (!session) {
      throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
    }

    const participant = session.participants.find(
      (p) =>
        p.userId === userId &&
        (p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED)
    );

    if (!participant) {
      throw new AppError('Join the session before confirming your spot.', 400, 'NOT_IN_SESSION');
    }

    // Validate restaurant availability & user cart prices
    const availability = await swiggyMcpAdapter.checkRestaurantAvailability(session.restaurant.slug);
    if (!availability.isAvailable) {
      throw new AppError('Restaurant is currently unavailable.', 409, 'RESTAURANT_UNAVAILABLE');
    }

    const userCart = await tx.cart.findUnique({
      where: { userId },
      include: { items: { include: { menuItem: true } } },
    });

    let recalculatedSummary = participant.orderSummary;
    let recalculatedTotal = Number(participant.itemTotal);

    if (userCart && userCart.restaurantId === session.restaurantId && userCart.items.length > 0) {
      recalculatedSummary = userCart.items.map((i) => `${i.quantity}× ${i.menuItem.name}`).join(', ');
      recalculatedTotal = userCart.items.reduce(
        (sum, i) => sum + Number(i.menuItem.price) * i.quantity,
        0
      );
    }

    await tx.groupParticipant.update({
      where: { id: participant.id },
      data: {
        status: ParticipantStatus.CONFIRMED,
        confirmedAt: new Date(),
        orderSummary: recalculatedSummary,
        itemTotal: recalculatedTotal,
      },
    });

    await tx.matchingHistory.create({
      data: {
        sessionId: session.id,
        userId,
        eventType: MatchingEventType.PARTICIPANT_CONFIRMED,
        details: { recalculatedTotal },
      },
    });

    const refreshedParticipants = await tx.groupParticipant.findMany({
      where: {
        sessionId: session.id,
        status: { in: [ParticipantStatus.JOINED, ParticipantStatus.CONFIRMED] },
      },
    });

    const confirmedCount = refreshedParticipants.filter(
      (p) => p.status === ParticipantStatus.CONFIRMED
    ).length;

    let nextStatus = session.status;
    if (
      refreshedParticipants.length >= session.requiredParticipants &&
      confirmedCount >= session.requiredParticipants
    ) {
      nextStatus = SessionStatus.GROUP_CONFIRMED;
    } else if (refreshedParticipants.length >= session.requiredParticipants) {
      nextStatus = SessionStatus.CONFIRMING;
    }

    if (nextStatus !== session.status) {
      await tx.matchingSession.update({
        where: { id: session.id },
        data: { status: nextStatus, version: { increment: 1 } },
      });

      if (nextStatus === SessionStatus.GROUP_CONFIRMED) {
        await tx.matchingHistory.create({
          data: {
            sessionId: session.id,
            eventType: MatchingEventType.GROUP_CONFIRMED,
            details: { confirmedCount },
          },
        });
      }
    }

    return tx.matchingSession.findUniqueOrThrow({
      where: { id: session.id },
      include: sessionInclude,
    });
  });

  await Promise.all([
    cacheDelete(SESSIONS_LIST_CACHE_KEY),
    cacheDelete(`smartmatch:session:${result.slug}`),
  ]);

  const mapped = mapSessionToFoodDrop(result, userId);
  emitToSession(result.slug, 'session:updated', mapped);
  emitToCampus(result.campus.slug, 'session:updated', mapped);
  emitToSession(result.slug, 'group:updated', mapped);
  emitToCampus(result.campus.slug, 'group:updated', mapped);
  if (result.status === SessionStatus.GROUP_CONFIRMED) {
    await cancelGroupExpiryJob(result.id);
    emitToSession(result.slug, 'session:confirmed', mapped);
    emitToSession(result.slug, 'group:confirmed', mapped);
    emitToCampus(result.campus.slug, 'group:confirmed', mapped);
    await enqueueNotificationJob({
      dedupeKey: `confirmed-${result.id}`,
      type: 'GROUP_CONFIRMED',
      title: `${result.title} confirmed!`,
      message: 'All squad members locked in their carts.',
      sessionId: result.id,
      sessionSlug: result.slug,
      campusSlug: result.campus.slug,
      userIds: result.participants.map((p) => p.userId),
    });
  }
  return mapped;
}

export async function extendSessionTimer(userId: string, sessionSlug: string, extraSeconds = 240) {
  const session = await prisma.matchingSession.findUnique({
    where: { slug: sessionSlug },
    include: { campus: true, participants: true },
  });

  if (!session) {
    throw new AppError('Matching session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const activeCount = session.participants.filter(
    (p) => p.status === ParticipantStatus.JOINED || p.status === ParticipantStatus.CONFIRMED
  ).length;

  const nextStatus =
    activeCount >= session.requiredParticipants
      ? SessionStatus.CONFIRMING
      : activeCount >= session.requiredParticipants - 1
      ? SessionStatus.ALMOST_THERE
      : SessionStatus.MATCHING_LIVE;

  const updated = await prisma.matchingSession.update({
    where: { id: session.id },
    data: {
      expiresAt: new Date(Date.now() + extraSeconds * 1000),
      initialSeconds: extraSeconds,
      status: nextStatus,
      version: { increment: 1 },
    },
    include: sessionInclude,
  });

  await prisma.matchingHistory.create({
    data: {
      sessionId: session.id,
      userId,
      eventType: MatchingEventType.STATUS_CHANGED,
      details: { action: 'TIMER_EXTENDED', extraSeconds, nextStatus },
    },
  });

  await Promise.all([
    cacheDelete(SESSIONS_LIST_CACHE_KEY),
    cacheDelete(`smartmatch:session:${updated.slug}`),
  ]);

  await scheduleGroupExpiryJob(
    {
      sessionId: updated.id,
      sessionSlug: updated.slug,
      campusSlug: updated.campus.slug,
      expectedVersion: updated.version,
    },
    extraSeconds * 1000
  );

  const mapped = mapSessionToFoodDrop(updated, userId);
  emitToSession(updated.slug, 'session:updated', mapped);
  emitToCampus(updated.campus.slug, 'session:updated', mapped);
  emitToSession(updated.slug, 'group:updated', mapped);
  emitToCampus(updated.campus.slug, 'group:updated', mapped);
  return mapped;
}
