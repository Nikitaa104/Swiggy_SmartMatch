import { prisma } from '../config/prisma.js';
import { cacheGetJson, cacheSetJson } from '../config/redis.js';
import { mapCampus } from '../utils/mappers.js';

const CAMPUSES_CACHE_KEY = 'smartmatch:campuses:all';

export async function listCampuses() {
  const cached = await cacheGetJson<ReturnType<typeof mapCampus>[]>(CAMPUSES_CACHE_KEY);
  if (cached) return cached;

  const campuses = await prisma.campus.findMany({
    orderBy: { activeStudentsCount: 'desc' },
  });
  const mapped = campuses.map(mapCampus);
  await cacheSetJson(CAMPUSES_CACHE_KEY, mapped, 120);
  return mapped;
}
