import { prisma } from '../config/prisma.js';
import { cacheGetJson, cacheSetJson } from '../config/redis.js';
import { AppError } from '../middleware/errorHandler.js';
import { mapMenuItem, mapRestaurant } from '../utils/mappers.js';

const RESTAURANTS_CACHE_KEY = 'smartmatch:restaurants:all';

export async function listRestaurants(filters?: {
  category?: string;
  query?: string;
  maxBudget?: number;
  vegOnly?: boolean;
}) {
  let mapped = await cacheGetJson<ReturnType<typeof mapRestaurant>[]>(RESTAURANTS_CACHE_KEY);

  if (!mapped) {
    const restaurants = await prisma.restaurant.findMany({
      include: { menuItems: { orderBy: { isBestseller: 'desc' } } },
      orderBy: [{ activeMatchingStudents: 'desc' }, { rating: 'desc' }],
    });
    mapped = restaurants.map(mapRestaurant);
    await cacheSetJson(RESTAURANTS_CACHE_KEY, mapped, 120);
  }

  return mapped.filter((r) => {
    if (filters?.category && filters.category !== 'all') {
      if (r.primaryCategory.toLowerCase() !== filters.category.toLowerCase()) {
        return false;
      }
    }
    if (filters?.maxBudget && r.priceForOne > filters.maxBudget) {
      return false;
    }
    if (filters?.vegOnly && !r.menu.some((m) => m.isVeg)) {
      return false;
    }
    if (filters?.query) {
      const q = filters.query.trim().toLowerCase();
      const matchesRest =
        r.name.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.primaryCategory.toLowerCase().includes(q);
      const matchesMenu = r.menu.some((m) => m.name.toLowerCase().includes(q));
      if (!matchesRest && !matchesMenu) return false;
    }
    return true;
  });
}

export async function getRestaurantBySlug(slug: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: { menuItems: { orderBy: { isBestseller: 'desc' } } },
  });
  if (!restaurant) {
    throw new AppError('Restaurant not found.', 404, 'RESTAURANT_NOT_FOUND');
  }
  return mapRestaurant(restaurant);
}

export async function getRestaurantMenu(slug: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: { menuItems: { orderBy: { isBestseller: 'desc' } } },
  });
  if (!restaurant) {
    throw new AppError('Restaurant not found.', 404, 'RESTAURANT_NOT_FOUND');
  }
  return {
    restaurantId: restaurant.slug,
    restaurantName: restaurant.name,
    items: restaurant.menuItems.map((m) => mapMenuItem(m, restaurant.slug)),
  };
}
