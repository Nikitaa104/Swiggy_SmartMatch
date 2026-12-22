import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function isValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export async function syncCampusLocation(campusId: string, lat: number, lng: number): Promise<void> {
  if (!isValidCoordinates(lat, lng)) return;
  await prisma.$executeRaw`
    UPDATE "Campus"
    SET "latitude" = ${lat},
        "longitude" = ${lng},
        "location" = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
    WHERE "id" = ${campusId}::uuid
  `;
}

export async function syncRestaurantLocation(
  restaurantId: string,
  lat: number,
  lng: number
): Promise<void> {
  if (!isValidCoordinates(lat, lng)) return;
  await prisma.$executeRaw`
    UPDATE "Restaurant"
    SET "latitude" = ${lat},
        "longitude" = ${lng},
        "location" = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
    WHERE "id" = ${restaurantId}::uuid
  `;
}

export async function syncSessionLocation(sessionId: string, lat: number, lng: number): Promise<void> {
  if (!isValidCoordinates(lat, lng)) return;
  await prisma.$executeRaw`
    UPDATE "MatchingSession"
    SET "latitude" = ${lat},
        "longitude" = ${lng},
        "location" = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
    WHERE "id" = ${sessionId}::uuid
  `;
}

export interface NearbySessionRow {
  id: string;
  slug: string;
  title: string;
  status: string;
  hostelZone: string;
  currentParticipants: number;
  requiredParticipants: number;
  budgetCap: number;
  restaurantSlug: string;
  restaurantName: string;
  primaryCategory: string;
  deliveryMinutes: number;
  campusSlug: string;
  institution: string;
  distanceMeters: number;
}

export async function findNearbySessions(params: {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  excludeSessionId?: string;
  limit?: number;
}): Promise<NearbySessionRow[]> {
  if (!isValidCoordinates(params.latitude, params.longitude)) {
    logger.warn({ params }, 'Invalid coordinates passed to findNearbySessions');
    return [];
  }

  const radius = Math.max(100, Math.min(params.radiusMeters ?? 3000, 50000));
  const limit = Math.max(1, Math.min(params.limit ?? 20, 100));

  const excludeClause = params.excludeSessionId
    ? Prisma.sql`AND ms."id" <> ${params.excludeSessionId}::uuid`
    : Prisma.empty;

  const rows = await prisma.$queryRaw<NearbySessionRow[]>`
    SELECT
      ms."id"::text AS "id",
      ms."slug" AS "slug",
      ms."title" AS "title",
      ms."status"::text AS "status",
      ms."hostelZone" AS "hostelZone",
      ms."currentParticipants" AS "currentParticipants",
      ms."requiredParticipants" AS "requiredParticipants",
      ms."budgetCap"::float8 AS "budgetCap",
      r."slug" AS "restaurantSlug",
      r."name" AS "restaurantName",
      r."primaryCategory" AS "primaryCategory",
      r."deliveryMinutes" AS "deliveryMinutes",
      c."slug" AS "campusSlug",
      c."institution" AS "institution",
      ST_Distance(
        ms."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography
      )::float8 AS "distanceMeters"
    FROM "MatchingSession" ms
    INNER JOIN "Restaurant" r ON r."id" = ms."restaurantId"
    INNER JOIN "Campus" c ON c."id" = ms."campusId"
    WHERE ms."location" IS NOT NULL
      AND ms."status" IN ('MATCHING_LIVE', 'ALMOST_THERE')
      AND ms."expiresAt" > NOW()
      AND ST_DWithin(
        ms."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography,
        ${radius}
      )
      ${excludeClause}
    ORDER BY "distanceMeters" ASC
    LIMIT ${limit}
  `;

  return rows;
}

export interface NearbyRestaurantRow {
  id: string;
  slug: string;
  name: string;
  cuisine: string;
  primaryCategory: string;
  priceForOne: number;
  deliveryMinutes: number;
  rating: number;
  activeMatchingStudents: number;
  distanceMeters: number;
}

export async function findNearbyRestaurants(params: {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  availableOnly?: boolean;
  category?: string;
  limit?: number;
}): Promise<NearbyRestaurantRow[]> {
  if (!isValidCoordinates(params.latitude, params.longitude)) {
    logger.warn({ params }, 'Invalid coordinates passed to findNearbyRestaurants');
    return [];
  }

  const radius = Math.max(100, Math.min(params.radiusMeters ?? 5000, 50000));
  const limit = Math.max(1, Math.min(params.limit ?? 20, 100));

  const availableClause =
    params.availableOnly !== false ? Prisma.sql`AND r."isAvailable" = true` : Prisma.empty;
  const categoryClause =
    params.category && params.category !== 'all'
      ? Prisma.sql`AND LOWER(r."primaryCategory") = LOWER(${params.category})`
      : Prisma.empty;

  return prisma.$queryRaw<NearbyRestaurantRow[]>`
    SELECT
      r."id"::text AS "id",
      r."slug" AS "slug",
      r."name" AS "name",
      r."cuisine" AS "cuisine",
      r."primaryCategory" AS "primaryCategory",
      r."priceForOne"::float8 AS "priceForOne",
      r."deliveryMinutes" AS "deliveryMinutes",
      r."rating"::float8 AS "rating",
      r."activeMatchingStudents" AS "activeMatchingStudents",
      ST_Distance(
        r."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography
      )::float8 AS "distanceMeters"
    FROM "Restaurant" r
    WHERE r."location" IS NOT NULL
      AND ST_DWithin(
        r."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography,
        ${radius}
      )
      ${availableClause}
      ${categoryClause}
    ORDER BY "distanceMeters" ASC
    LIMIT ${limit}
  `;
}

export interface NearbyZoneRow {
  id: string;
  slug: string;
  label: string;
  zone: string;
  institution: string;
  activeDropsCount: number;
  activeStudentsCount: number;
  distanceMeters: number;
}

export async function findCompatibleDeliveryZones(params: {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
}): Promise<NearbyZoneRow[]> {
  if (!isValidCoordinates(params.latitude, params.longitude)) {
    return [];
  }
  const radius = Math.max(100, Math.min(params.radiusMeters ?? 3000, 50000));

  return prisma.$queryRaw<NearbyZoneRow[]>`
    SELECT
      c."id"::text AS "id",
      c."slug" AS "slug",
      c."label" AS "label",
      c."zone" AS "zone",
      c."institution" AS "institution",
      c."activeDropsCount" AS "activeDropsCount",
      c."activeStudentsCount" AS "activeStudentsCount",
      ST_Distance(
        c."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography
      )::float8 AS "distanceMeters"
    FROM "Campus" c
    WHERE c."location" IS NOT NULL
      AND ST_DWithin(
        c."location",
        ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography,
        ${radius}
      )
    ORDER BY "distanceMeters" ASC
  `;
}

export async function calculateDistanceMeters(
  from: Coordinates,
  to: Coordinates
): Promise<number | null> {
  if (!isValidCoordinates(from.latitude, from.longitude) || !isValidCoordinates(to.latitude, to.longitude)) {
    return null;
  }

  const rows = await prisma.$queryRaw<{ distanceMeters: number }[]>`
    SELECT ST_Distance(
      ST_SetSRID(ST_MakePoint(${from.longitude}, ${from.latitude}), 4326)::geography,
      ST_SetSRID(ST_MakePoint(${to.longitude}, ${to.latitude}), 4326)::geography
    )::float8 AS "distanceMeters"
  `;
  return rows[0]?.distanceMeters ?? null;
}

export async function getCampusDemandAnalytics() {
  const [zones, popularRestaurants, peakHours] = await Promise.all([
    prisma.$queryRaw<
      {
        campusSlug: string;
        zone: string;
        institution: string;
        activeSessions: number;
        totalParticipants: number;
      }[]
    >`
      SELECT
        c."slug" AS "campusSlug",
        c."zone" AS "zone",
        c."institution" AS "institution",
        COUNT(ms."id")::int AS "activeSessions",
        COALESCE(SUM(ms."currentParticipants"), 0)::int AS "totalParticipants"
      FROM "Campus" c
      LEFT JOIN "MatchingSession" ms
        ON ms."campusId" = c."id"
        AND ms."status" IN ('MATCHING_LIVE', 'ALMOST_THERE', 'CONFIRMING')
        AND ms."expiresAt" > NOW()
      GROUP BY c."id", c."slug", c."zone", c."institution"
      ORDER BY "activeSessions" DESC, "totalParticipants" DESC
    `,
    prisma.$queryRaw<
      {
        restaurantSlug: string;
        name: string;
        primaryCategory: string;
        sessionCount: number;
      }[]
    >`
      SELECT
        r."slug" AS "restaurantSlug",
        r."name" AS "name",
        r."primaryCategory" AS "primaryCategory",
        COUNT(ms."id")::int AS "sessionCount"
      FROM "Restaurant" r
      LEFT JOIN "MatchingSession" ms ON ms."restaurantId" = r."id"
      GROUP BY r."id", r."slug", r."name", r."primaryCategory"
      ORDER BY "sessionCount" DESC, r."activeMatchingStudents" DESC
      LIMIT 6
    `,
    prisma.$queryRaw<{ hourOfDay: number; orderCount: number }[]>`
      SELECT
        EXTRACT(HOUR FROM o."createdAt")::int AS "hourOfDay",
        COUNT(o."id")::int AS "orderCount"
      FROM "Order" o
      GROUP BY "hourOfDay"
      ORDER BY "orderCount" DESC
      LIMIT 5
    `,
  ]);

  return {
    zones,
    popularRestaurants,
    peakHours,
  };
}
