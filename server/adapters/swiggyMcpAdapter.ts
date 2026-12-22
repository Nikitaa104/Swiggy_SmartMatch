import { logger } from '../config/logger.js';
import { prisma } from '../config/prisma.js';
import { swiggyFoodService } from '../services/swiggyFoodService.js';

export interface SwiggyAvailabilityResult {
  restaurantId: string;
  isAvailable: boolean;
  estimatedDeliveryMinutes: number;
  unavailableItemSlugs: string[];
  source: 'swiggy-mcp' | 'local-mock-adapter';
}

/**
 * Integration adapter for Swiggy Food MCP.
 * When a SmartMatch user has a connected Swiggy OAuth 2.1 account, queries Swiggy's
 * official Food MCP server via @modelcontextprotocol/sdk.
 * Otherwise falls back to PostgreSQL + clearly labelled local mock adapter behavior.
 */
class SwiggyMcpAdapter {
  async checkRestaurantAvailability(
    restaurantSlug: string,
    requestedItemSlugs: string[] = [],
    userId?: string
  ): Promise<SwiggyAvailabilityResult> {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: restaurantSlug },
      include: { menuItems: true },
    });

    if (userId) {
      const connection = await prisma.swiggyOAuthConnection.findUnique({
        where: { userId },
        select: { status: true },
      });

      if (connection?.status === 'CONNECTED' && restaurant?.mcpRestaurantId) {
        try {
          const mcpResult = await swiggyFoodService.getRestaurantDetails(userId, {
            restaurantId: restaurant.mcpRestaurantId,
          });
          const data = (mcpResult.parsedData ?? {}) as Record<string, unknown>;
          const isAvailable =
            typeof data.isAvailable === 'boolean'
              ? data.isAvailable
              : typeof data.available === 'boolean'
                ? data.available
                : restaurant.isAvailable;

          return {
            restaurantId: restaurant.slug,
            isAvailable,
            estimatedDeliveryMinutes:
              typeof data.deliveryMinutes === 'number'
                ? data.deliveryMinutes
                : restaurant.deliveryMinutes,
            unavailableItemSlugs: [],
            source: 'swiggy-mcp',
          };
        } catch (err) {
          logger.warn(
            { err: (err as Error).message, restaurantSlug, userId },
            'Swiggy Food MCP availability check failed; falling back to local PostgreSQL state'
          );
        }
      }
    }

    if (!restaurant) {
      return {
        restaurantId: restaurantSlug,
        isAvailable: false,
        estimatedDeliveryMinutes: 0,
        unavailableItemSlugs: requestedItemSlugs,
        source: 'local-mock-adapter',
      };
    }

    const availableMap = new Map(restaurant.menuItems.map((m) => [m.slug, m.isAvailable]));
    const unavailableItemSlugs = requestedItemSlugs.filter((slug) => availableMap.get(slug) === false);

    return {
      restaurantId: restaurant.slug,
      isAvailable: restaurant.isAvailable,
      estimatedDeliveryMinutes: restaurant.deliveryMinutes,
      unavailableItemSlugs,
      source: 'local-mock-adapter',
    };
  }
}

export const swiggyMcpAdapter = new SwiggyMcpAdapter();
