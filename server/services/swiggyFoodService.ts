import { logger } from '../config/logger.js';
import { prisma } from '../config/prisma.js';
import { SwiggyIntegrationError } from '../integrations/swiggy/errors.js';
import {
  McpToolCallResult,
  McpToolDefinition,
  SwiggyMcpClient,
  TransportFactory,
} from '../integrations/swiggy/swiggyMcpClient.js';
import { getValidSwiggyAccessToken } from './swiggyAuthService.js';

export type FoodCapability =
  | 'addresses.list'
  | 'addresses.create'
  | 'restaurants.search'
  | 'restaurants.details'
  | 'menu.get'
  | 'menu.search'
  | 'cart.get'
  | 'cart.add'
  | 'cart.update'
  | 'cart.clear'
  | 'cart.coupons'
  | 'cart.applyCoupon'
  | 'bill.review'
  | 'order.place'
  | 'order.track';

interface CapabilityMatcher {
  namePatterns: RegExp[];
  descriptionPatterns: RegExp[];
}

const CAPABILITY_MATCHERS: Record<FoodCapability, CapabilityMatcher> = {
  'addresses.list': {
    namePatterns: [/get.*address/i, /list.*address/i, /^addresses?$/i],
    descriptionPatterns: [/saved.*address/i, /delivery address/i],
  },
  'addresses.create': {
    namePatterns: [/create.*address/i, /add.*address/i],
    descriptionPatterns: [/create.*address/i, /new.*delivery address/i],
  },
  'restaurants.search': {
    namePatterns: [/search.*restaurant/i, /find.*restaurant/i, /discover.*restaurant/i],
    descriptionPatterns: [/search.*restaurant/i, /local restaurant/i],
  },
  'restaurants.details': {
    namePatterns: [/restaurant.*detail/i, /get.*restaurant(?!.*menu)/i],
    descriptionPatterns: [/restaurant detail/i, /restaurant info/i],
  },
  'menu.get': {
    namePatterns: [/get.*restaurant.*menu/i, /get.*menu/i, /restaurant.*menu/i],
    descriptionPatterns: [/restaurant.*menu/i, /categories and dishes/i],
  },
  'menu.search': {
    namePatterns: [/search.*menu/i, /search.*dish/i, /search.*item/i],
    descriptionPatterns: [/search.*dish/i, /menu item/i],
  },
  'cart.get': {
    namePatterns: [/get.*cart/i, /view.*cart/i, /fetch.*cart/i],
    descriptionPatterns: [/current.*cart/i, /food.*cart/i],
  },
  'cart.add': {
    namePatterns: [/add.*cart/i, /update.*cart/i, /modify.*cart/i],
    descriptionPatterns: [/add.*item.*cart/i, /add to cart/i],
  },
  'cart.update': {
    namePatterns: [/update.*cart/i, /modify.*cart/i, /set.*cart/i],
    descriptionPatterns: [/update.*cart/i, /quantity/i],
  },
  'cart.clear': {
    namePatterns: [/flush.*cart/i, /clear.*cart/i, /empty.*cart/i],
    descriptionPatterns: [/clear.*cart/i, /empty.*cart/i],
  },
  'cart.coupons': {
    namePatterns: [/fetch.*coupon/i, /get.*coupon/i, /list.*coupon/i, /offer/i],
    descriptionPatterns: [/coupon/i, /discount offer/i],
  },
  'cart.applyCoupon': {
    namePatterns: [/apply.*coupon/i, /use.*coupon/i],
    descriptionPatterns: [/apply.*coupon/i],
  },
  'bill.review': {
    namePatterns: [/bill/i, /checkout.*preview/i, /get.*cart/i],
    descriptionPatterns: [/pricing breakdown/i, /bill/i, /total payable/i],
  },
  'order.place': {
    namePatterns: [/place.*order/i, /create.*order/i, /checkout/i],
    descriptionPatterns: [/place.*order/i, /submit.*order/i],
  },
  'order.track': {
    namePatterns: [/track.*order/i, /order.*status/i, /get.*order/i],
    descriptionPatterns: [/track.*order/i, /order status/i, /eta/i],
  },
};

export interface SwiggyFoodServiceDeps {
  getAccessToken?: (userId: string, opts?: { forceRefresh?: boolean }) => Promise<string>;
  transportFactory?: TransportFactory;
}

/**
 * Resolves a discovered MCP tool for a given semantic capability without hardcoding tool names.
 */
export function resolveToolForCapability(
  tools: McpToolDefinition[],
  capability: FoodCapability
): McpToolDefinition | null {
  const matcher = CAPABILITY_MATCHERS[capability];

  for (const pattern of matcher.namePatterns) {
    const match = tools.find((t) => pattern.test(t.name));
    if (match) return match;
  }

  for (const pattern of matcher.descriptionPatterns) {
    const match = tools.find((t) => t.description && pattern.test(t.description));
    if (match) return match;
  }

  return null;
}

/**
 * Maps canonical SmartMatch arguments onto the discovered tool's declared inputSchema properties.
 */
export function mapArgumentsToToolSchema(
  tool: McpToolDefinition,
  canonicalArgs: Record<string, unknown>,
  aliases: Record<string, string[]> = {}
): Record<string, unknown> {
  const props = tool.inputSchema?.properties;
  if (!props) {
    return canonicalArgs;
  }

  const mapped: Record<string, unknown> = {};
  const propKeys = Object.keys(props);

  for (const [key, value] of Object.entries(canonicalArgs)) {
    if (value === undefined) continue;
    if (propKeys.includes(key)) {
      mapped[key] = value;
      continue;
    }
    const candidates = aliases[key] ?? [];
    const matchedProp = candidates.find((c) => propKeys.includes(c));
    if (matchedProp) {
      mapped[matchedProp] = value;
    }
  }

  return mapped;
}

export class SwiggyFoodService {
  private readonly getAccessToken: (
    userId: string,
    opts?: { forceRefresh?: boolean }
  ) => Promise<string>;
  private readonly transportFactory?: TransportFactory;

  constructor(deps?: SwiggyFoodServiceDeps) {
    this.getAccessToken =
      deps?.getAccessToken ?? ((userId, opts) => getValidSwiggyAccessToken(userId, opts));
    this.transportFactory = deps?.transportFactory;
  }

  private async withUserClient<T>(
    userId: string,
    fn: (client: SwiggyMcpClient) => Promise<T>,
    options?: { allowAuthRetry?: boolean }
  ): Promise<T> {
    const allowAuthRetry = options?.allowAuthRetry ?? true;
    const accessToken = await this.getAccessToken(userId, { forceRefresh: false });
    const client = new SwiggyMcpClient({
      accessToken,
      transportFactory: this.transportFactory,
    });

    try {
      await client.connect();
      return await fn(client);
    } catch (err) {
      if (
        allowAuthRetry &&
        err instanceof SwiggyIntegrationError &&
        err.code === 'SWIGGY_TOKEN_EXPIRED'
      ) {
        await client.close();
        const refreshedToken = await this.getAccessToken(userId, { forceRefresh: true });
        const retryClient = new SwiggyMcpClient({
          accessToken: refreshedToken,
          transportFactory: this.transportFactory,
        });
        try {
          await retryClient.connect();
          return await fn(retryClient);
        } finally {
          await retryClient.close();
        }
      }
      throw err;
    } finally {
      await client.close();
    }
  }

  async discoverTools(userId: string): Promise<McpToolDefinition[]> {
    return this.withUserClient(userId, (client) => client.listTools(true));
  }

  private async invokeCapability(
    userId: string,
    capability: FoodCapability,
    canonicalArgs: Record<string, unknown>,
    aliases: Record<string, string[]> = {},
    options?: { allowAuthRetry?: boolean }
  ): Promise<McpToolCallResult & { resolvedToolName: string }> {
    return this.withUserClient(
      userId,
      async (client) => {
        const tools = await client.listTools();
        const tool = resolveToolForCapability(tools, capability);
        if (!tool) {
          throw new SwiggyIntegrationError(
            `Swiggy Food MCP does not expose a tool for capability "${capability}".`,
            501,
            'SWIGGY_TOOL_NOT_FOUND',
            { details: { capability, discoveredTools: tools.map((t) => t.name) } }
          );
        }

        const mappedArgs = mapArgumentsToToolSchema(tool, canonicalArgs, aliases);
        const result = await client.callTool(tool.name, mappedArgs);
        return { ...result, resolvedToolName: tool.name };
      },
      options
    );
  }

  async getAddresses(userId: string, page = 1) {
    return this.invokeCapability(
      userId,
      'addresses.list',
      { page },
      { page: ['pageNumber', 'offset'] }
    );
  }

  async searchRestaurants(
    userId: string,
    params: { query: string; addressId?: string; latitude?: number; longitude?: number }
  ) {
    return this.invokeCapability(userId, 'restaurants.search', params, {
      query: ['searchQuery', 'keyword', 'q', 'restaurantName'],
      addressId: ['address_id', 'selectedAddressId'],
      latitude: ['lat'],
      longitude: ['lng', 'lon'],
    });
  }

  async getRestaurantDetails(userId: string, params: { restaurantId: string; addressId?: string }) {
    try {
      return await this.invokeCapability(userId, 'restaurants.details', params, {
        restaurantId: ['restaurant_id', 'id', 'slug'],
        addressId: ['address_id'],
      });
    } catch (err) {
      // Some MCP servers return restaurant details alongside menu
      if (err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_TOOL_NOT_FOUND') {
        return this.getRestaurantMenu(userId, { restaurantId: params.restaurantId });
      }
      throw err;
    }
  }

  async getRestaurantMenu(
    userId: string,
    params: { restaurantId: string; page?: number; query?: string }
  ) {
    return this.invokeCapability(userId, 'menu.get', params, {
      restaurantId: ['restaurant_id', 'id', 'slug'],
      page: ['pageNumber', 'offset'],
      query: ['searchQuery', 'q'],
    });
  }

  async searchMenu(userId: string, params: { query: string; addressId?: string }) {
    return this.invokeCapability(userId, 'menu.search', params, {
      query: ['searchQuery', 'dishName', 'q'],
      addressId: ['address_id'],
    });
  }

  async getCart(userId: string) {
    return this.invokeCapability(userId, 'cart.get', {});
  }

  async addToCart(
    userId: string,
    params: {
      restaurantId: string;
      menuItemId: string;
      quantity: number;
      addressId?: string;
    }
  ) {
    return this.invokeCapability(userId, 'cart.add', params, {
      restaurantId: ['restaurant_id', 'restId'],
      menuItemId: ['itemId', 'item_id', 'dishId'],
      quantity: ['qty', 'count'],
      addressId: ['address_id'],
    });
  }

  async clearCart(userId: string) {
    return this.invokeCapability(userId, 'cart.clear', {});
  }

  async getCoupons(userId: string) {
    return this.invokeCapability(userId, 'cart.coupons', {});
  }

  async applyCoupon(userId: string, couponCode: string) {
    return this.invokeCapability(
      userId,
      'cart.applyCoupon',
      { couponCode },
      { couponCode: ['coupon_code', 'code'] }
    );
  }

  async reviewBill(userId: string) {
    return this.invokeCapability(userId, 'bill.review', {});
  }

  /**
   * Places an individual Swiggy order ONLY when explicitly confirmed by the user.
   * Never blindly retries order placement; uses idempotencyKey + order tracking reconciliation.
   */
  async placeOrder(
    userId: string,
    params: {
      addressId?: string;
      paymentMethod?: string;
      idempotencyKey: string;
      explicitUserConfirmation: boolean;
    }
  ) {
    if (!params.explicitUserConfirmation) {
      throw new SwiggyIntegrationError(
        'Explicit user confirmation is required before placing a Swiggy order.',
        400,
        'SWIGGY_CART_VALIDATION_ERROR'
      );
    }

    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existingOrder?.mcpOrderId) {
      throw new SwiggyIntegrationError(
        `Order already placed for idempotencyKey (${existingOrder.mcpOrderId}).`,
        409,
        'SWIGGY_DUPLICATE_ORDER',
        { details: { orderCode: existingOrder.orderCode, mcpOrderId: existingOrder.mcpOrderId } }
      );
    }

    try {
      // allowAuthRetry: false so we NEVER blindly retry an order-placement request
      return await this.invokeCapability(
        userId,
        'order.place',
        {
          addressId: params.addressId,
          paymentMethod: params.paymentMethod,
        },
        {
          addressId: ['address_id', 'selectedAddressId'],
          paymentMethod: ['payment_method', 'paymentMode'],
        },
        { allowAuthRetry: false }
      );
    } catch (err) {
      logger.warn(
        { err: (err as Error).message, userId, idempotencyKey: params.idempotencyKey },
        'Swiggy order placement failed; attempting status reconciliation via trackOrder'
      );

      try {
        const reconciled = await this.trackOrder(userId, {});
        throw new SwiggyIntegrationError(
          'Swiggy order placement did not complete cleanly. Please verify your active orders before retrying.',
          502,
          'SWIGGY_ORDER_PLACEMENT_FAILED',
          { details: { reconciledActiveOrders: reconciled.parsedData } }
        );
      } catch (reconcileErr) {
        if (reconcileErr instanceof SwiggyIntegrationError) {
          throw reconcileErr;
        }
        throw err;
      }
    }
  }

  async trackOrder(userId: string, params: { orderId?: string }) {
    return this.invokeCapability(userId, 'order.track', params, {
      orderId: ['order_id', 'swiggyOrderId'],
    });
  }
}

export const swiggyFoodService = new SwiggyFoodService();
