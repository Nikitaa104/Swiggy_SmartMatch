import { MatchingEventType, SessionStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { enqueueNotificationJob } from '../queues/notification.queue.js';
import { publishRealtimeEvent } from '../sockets/emitter.js';
import { findNearbyRestaurants, isValidCoordinates } from './geospatialService.js';

export interface MatchedDishPair {
  originalItemId: string;
  originalItemName: string;
  suggestedItemId: string;
  suggestedItemName: string;
  priceDelta: number;
}

export interface AlternativeRecommendationDto {
  restaurantId: string;
  sourceRestaurantId: string;
  similarityScore: number;
  reasons: string[];
  matchedDishPairs: MatchedDishPair[];
  activeDropId?: string;
}

export async function getRestaurantAlternatives(
  sourceRestaurantSlug: string,
  options?: { campusSlug?: string; vegOnly?: boolean; maxBudget?: number }
): Promise<AlternativeRecommendationDto[]> {
  const source = await prisma.restaurant.findUnique({
    where: { slug: sourceRestaurantSlug },
    include: { menuItems: true },
  });

  if (!source) {
    throw new AppError('Source restaurant not found.', 404, 'RESTAURANT_NOT_FOUND');
  }

  const sourceLat = Number(source.latitude);
  const sourceLng = Number(source.longitude);
  const nearbyRows = isValidCoordinates(sourceLat, sourceLng)
    ? await findNearbyRestaurants({
        latitude: sourceLat,
        longitude: sourceLng,
        radiusMeters: 5000,
        availableOnly: true,
      })
    : [];

  const nearbyIds = nearbyRows.map((r) => r.id).filter((id) => id !== source.id);
  const distanceById = new Map(nearbyRows.map((r) => [r.id, r.distanceMeters]));

  const candidates = await prisma.restaurant.findMany({
    where: {
      id: nearbyIds.length > 0 ? { in: nearbyIds } : { not: source.id },
      isAvailable: true,
    },
    include: {
      menuItems: { where: { isAvailable: true } },
      sessions: {
        where: {
          status: { in: [SessionStatus.MATCHING_LIVE, SessionStatus.ALMOST_THERE] },
          expiresAt: { gt: new Date() },
          ...(options?.campusSlug ? { campus: { slug: options.campusSlug } } : {}),
        },
        orderBy: { currentParticipants: 'desc' },
        take: 1,
      },
    },
  });

  const scored = candidates.map((cand) => {
    const reasons: string[] = [];
    let score = 0;

    // 1. Cuisine & category similarity (40 pts)
    if (cand.primaryCategory.toLowerCase() === source.primaryCategory.toLowerCase()) {
      score += 40;
      reasons.push(`Same ${cand.primaryCategory} craving`);
    } else {
      const sourceTokens = new Set(source.cuisine.toLowerCase().split(/[\s,]+/));
      const overlap = cand.cuisine
        .toLowerCase()
        .split(/[\s,]+/)
        .filter((t) => sourceTokens.has(t)).length;
      score += Math.min(24, overlap * 10);
      if (overlap > 0) reasons.push('Similar cuisine style');
    }

    // 2. Budget compatibility (25 pts)
    const targetBudget = options?.maxBudget ?? Number(source.priceForOne);
    const priceDiff = Number(cand.priceForOne) - targetBudget;
    if (priceDiff <= 0) {
      score += 25;
      reasons.push(`Budget-friendly (₹${Number(cand.priceForOne)} avg for one)`);
    } else if (priceDiff <= 30) {
      score += 17;
      reasons.push(`Close to your ₹${targetBudget} budget`);
    } else {
      score += 8;
    }

    // 3. Campus demand & active squad availability (25 pts)
    if (cand.sessions.length > 0) {
      const activeDrop = cand.sessions[0];
      score += 25;
      reasons.push(
        `Live squad active (${activeDrop.currentParticipants}/${activeDrop.requiredParticipants} joined)`
      );
    } else if (cand.activeMatchingStudents >= 4) {
      score += 18;
      reasons.push(`${cand.activeMatchingStudents} students matching nearby`);
    } else {
      score += 8;
    }

    // 4. Delivery speed, distance & rating (10 pts)
    const distMeters = distanceById.get(cand.id);
    if (distMeters !== undefined && distMeters <= 2500) {
      score += 4;
      reasons.push(`${(distMeters / 1000).toFixed(1)} km away`);
    }
    if (cand.deliveryMinutes <= source.deliveryMinutes) {
      score += 4;
      reasons.push(`Faster ${cand.deliveryMinutes} min delivery`);
    }
    if (Number(cand.rating) >= 4.4) {
      score += 2;
    }

    // Match dishes deterministically by category + tag overlap + veg preference
    const matchedDishPairs: MatchedDishPair[] = [];
    for (const orig of source.menuItems.slice(0, 3)) {
      const pool = options?.vegOnly
        ? cand.menuItems.filter((m) => m.isVeg)
        : cand.menuItems;

      if (pool.length === 0) continue;

      let bestItem = pool[0];
      let bestMatchWeight = -1;

      for (const candidateItem of pool) {
        let weight = 0;
        if (candidateItem.category.toLowerCase() === orig.category.toLowerCase()) weight += 5;
        if (candidateItem.isVeg === orig.isVeg) weight += 3;
        const origTags = new Set(orig.tags);
        const tagMatches = candidateItem.tags.filter((t) => origTags.has(t)).length;
        weight += tagMatches * 2;
        if (weight > bestMatchWeight) {
          bestMatchWeight = weight;
          bestItem = candidateItem;
        }
      }

      matchedDishPairs.push({
        originalItemId: orig.slug,
        originalItemName: orig.name,
        suggestedItemId: bestItem.slug,
        suggestedItemName: bestItem.name,
        priceDelta: Number(bestItem.price) - Number(orig.price),
      });
    }

    return {
      restaurantId: cand.slug,
      sourceRestaurantId: source.slug,
      similarityScore: Math.min(99, score),
      reasons: reasons.slice(0, 3),
      matchedDishPairs,
      activeDropId: cand.sessions[0]?.slug,
    };
  });

  scored.sort((a, b) => b.similarityScore - a.similarityScore);
  const top = scored.slice(0, 3);

  if (options?.campusSlug && top.length > 0) {
    publishRealtimeEvent({
      event: 'alternatives:available',
      payload: { sourceRestaurantId: sourceRestaurantSlug, recommendations: top },
      campusSlug: options.campusSlug,
    });
    publishRealtimeEvent({
      event: 'group:alternatives_found',
      payload: { sourceRestaurantId: sourceRestaurantSlug, recommendations: top },
      campusSlug: options.campusSlug,
    });
    await enqueueNotificationJob({
      dedupeKey: `alts-${sourceRestaurantSlug}-${options.campusSlug}-${Math.floor(Date.now() / 60000)}`,
      type: 'ALTERNATIVES_AVAILABLE',
      title: 'Alternative restaurants available',
      message: `Found ${top.length} similar kitchens near ${options.campusSlug}.`,
      campusSlug: options.campusSlug,
    });
  }

  return top;
}

export async function switchCartToAlternativeWithConsent(
  userId: string,
  payload: {
    targetRestaurantSlug: string;
    itemMappings: { originalItemId: string; suggestedItemId: string }[];
    targetDropSlug?: string;
    sourceSessionSlug?: string;
  }
) {
  const targetRestaurant = await prisma.restaurant.findUnique({
    where: { slug: payload.targetRestaurantSlug },
    include: { menuItems: { where: { isAvailable: true } } },
  });

  if (!targetRestaurant || !targetRestaurant.isAvailable) {
    throw new AppError('Target restaurant is unavailable.', 409, 'RESTAURANT_UNAVAILABLE');
  }

  const targetSession = payload.targetDropSlug
    ? await prisma.matchingSession.findUnique({ where: { slug: payload.targetDropSlug } })
    : null;

  const updatedCart = await prisma.$transaction(async (tx) => {
    const existingCart = await tx.cart.findUnique({
      where: { userId },
      include: { items: { include: { menuItem: true } } },
    });

    const newItemMap = new Map<string, { menuItemId: string; quantity: number; unitPrice: number }>();

    if (existingCart && existingCart.items.length > 0) {
      for (const entry of existingCart.items) {
        const mapping = payload.itemMappings.find((m) => m.originalItemId === entry.menuItem.slug);
        const targetItem = mapping
          ? targetRestaurant.menuItems.find((m) => m.slug === mapping.suggestedItemId)
          : targetRestaurant.menuItems[0];

        if (targetItem) {
          const prev = newItemMap.get(targetItem.id);
          if (prev) {
            prev.quantity += entry.quantity;
          } else {
            newItemMap.set(targetItem.id, {
              menuItemId: targetItem.id,
              quantity: entry.quantity,
              unitPrice: Number(targetItem.price),
            });
          }
        }
      }
    }

    if (newItemMap.size === 0 && targetRestaurant.menuItems[0]) {
      const fallback = targetRestaurant.menuItems[0];
      newItemMap.set(fallback.id, {
        menuItemId: fallback.id,
        quantity: 1,
        unitPrice: Number(fallback.price),
      });
    }

    const cart = await tx.cart.upsert({
      where: { userId },
      create: {
        userId,
        restaurantId: targetRestaurant.id,
        sessionId: targetSession?.id ?? null,
        items: {
          create: Array.from(newItemMap.values()),
        },
      },
      update: {
        restaurantId: targetRestaurant.id,
        sessionId: targetSession?.id ?? null,
        items: {
          deleteMany: {},
          create: Array.from(newItemMap.values()),
        },
      },
      include: {
        restaurant: true,
        items: { include: { menuItem: true } },
      },
    });

    if (payload.sourceSessionSlug) {
      const sourceSession = await tx.matchingSession.findUnique({
        where: { slug: payload.sourceSessionSlug },
      });
      if (sourceSession) {
        await tx.matchingHistory.create({
          data: {
            sessionId: sourceSession.id,
            userId,
            eventType: MatchingEventType.ALTERNATIVE_SWITCHED,
            details: {
              targetRestaurantSlug: targetRestaurant.slug,
              targetDropSlug: payload.targetDropSlug,
            },
          },
        });
      }
    }

    return cart;
  });

  return updatedCart;
}
