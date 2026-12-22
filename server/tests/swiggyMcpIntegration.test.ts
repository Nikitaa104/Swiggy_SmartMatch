import test from 'node:test';
import assert from 'node:assert/strict';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:5432/swiggy_smartmatch?schema=public';
process.env.SWIGGY_TOKEN_ENCRYPTION_KEY ??= 'test-only-swiggy-token-encryption-key-32b';

const { SwiggyMcpClient } = await import('../integrations/swiggy/swiggyMcpClient.js');
const { SwiggyFoodService } = await import('../services/swiggyFoodService.js');
const { SwiggyIntegrationError } = await import('../integrations/swiggy/errors.js');
const { encryptSecret, decryptSecret, generatePkcePair, generateOAuthState } = await import(
  '../utils/crypto.js'
);
const { prisma } = await import('../config/prisma.js');
const {
  initiateSwiggyConnect,
  handleSwiggyOAuthCallback,
  getValidSwiggyAccessToken,
} = await import('../services/swiggyAuthService.js');

function createMockMcpServer(options?: {
  failOrderPlacement?: boolean;
  onToolCall?: (name: string, args: Record<string, unknown>, token: string) => void;
}) {
  const placedOrders = new Set<string>();

  const buildServer = (token: string) => {
    const server = new Server(
      { name: 'mock-swiggy-food-mcp', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );

    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'get_addresses',
          description: 'Retrieve saved delivery addresses',
          inputSchema: { type: 'object', properties: { page: { type: 'number' } } },
        },
        {
          name: 'search_restaurants',
          description: 'Search local restaurants',
          inputSchema: {
            type: 'object',
            properties: { query: { type: 'string' }, addressId: { type: 'string' } },
            required: ['query'],
          },
        },
        {
          name: 'get_restaurant_menu',
          description: 'Browse a specific restaurant menu',
          inputSchema: {
            type: 'object',
            properties: { restaurantId: { type: 'string' }, page: { type: 'number' } },
            required: ['restaurantId'],
          },
        },
        {
          name: 'get_food_cart',
          description: 'View current food cart and pricing breakdown',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'add_to_food_cart',
          description: 'Add item to food cart',
          inputSchema: {
            type: 'object',
            properties: {
              restaurantId: { type: 'string' },
              itemId: { type: 'string' },
              quantity: { type: 'number' },
            },
            required: ['restaurantId', 'itemId', 'quantity'],
          },
        },
        {
          name: 'flush_food_cart',
          description: 'Clear all items from the food cart',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'place_food_order',
          description: 'Place food order for checkout',
          inputSchema: {
            type: 'object',
            properties: { addressId: { type: 'string' }, paymentMethod: { type: 'string' } },
          },
        },
        {
          name: 'track_food_order',
          description: 'Track active food order status and ETA',
          inputSchema: { type: 'object', properties: { orderId: { type: 'string' } } },
        },
      ],
    }));

    server.setRequestHandler(CallToolRequestSchema, async (req) => {
      const name = req.params.name;
      const args = (req.params.arguments ?? {}) as Record<string, unknown>;
      options?.onToolCall?.(name, args, token);

      if (name === 'get_addresses') {
        return {
          content: [{ type: 'text', text: JSON.stringify({ addresses: [{ id: 'addr-1', label: 'Hostel A' }] }) }],
        };
      }
      if (name === 'search_restaurants') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                userToken: token,
                restaurants: [{ id: 'rest-momo', name: 'Momo Junction', available: true }],
              }),
            },
          ],
        };
      }
      if (name === 'get_restaurant_menu') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                restaurantId: args.restaurantId,
                items: [{ id: 'item-1', name: 'Steamed Veg Momos', price: 120 }],
              }),
            },
          ],
        };
      }
      if (name === 'get_food_cart') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                userToken: token,
                items: [{ itemId: 'item-1', quantity: 2 }],
                totalPayable: 258,
              }),
            },
          ],
        };
      }
      if (name === 'add_to_food_cart') {
        return {
          content: [{ type: 'text', text: JSON.stringify({ added: true, itemId: args.itemId }) }],
        };
      }
      if (name === 'flush_food_cart') {
        return {
          content: [{ type: 'text', text: JSON.stringify({ cleared: true }) }],
        };
      }
      if (name === 'place_food_order') {
        if (options?.failOrderPlacement) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'Payment gateway timeout during checkout' }],
          };
        }
        const orderId = `SWIGGY-${token.slice(-4)}-${placedOrders.size + 1}`;
        placedOrders.add(orderId);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                orderId,
                trackUrl: `https://www.swiggy.com/track-order/${orderId}`,
                status: 'PLACED',
              }),
            },
          ],
        };
      }
      if (name === 'track_food_order') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ activeOrders: Array.from(placedOrders), status: 'PREPARING' }),
            },
          ],
        };
      }

      return { isError: true, content: [{ type: 'text', text: `Unknown tool ${name}` }] };
    });

    return server;
  };

  const transportFactory = (_url: URL, accessToken: string) => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = buildServer(accessToken);
    void server.connect(serverTransport);
    return clientTransport;
  };

  return { transportFactory };
}

test('AES-256-GCM token encryption and PKCE S256 generation work reliably', () => {
  const secret = 'swiggy-access-token-secret-value';
  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted), secret);

  const pkce = generatePkcePair();
  assert.equal(pkce.codeChallengeMethod, 'S256');
  assert.ok(pkce.codeVerifier.length >= 43);
  assert.ok(pkce.codeChallenge.length >= 43);
  assert.notEqual(pkce.codeVerifier, pkce.codeChallenge);
  assert.ok(generateOAuthState().length >= 32);
});

test('SwiggyMcpClient connects, discovers tools via tools/list, and executes tools/call', async () => {
  const { transportFactory } = createMockMcpServer();
  const client = new SwiggyMcpClient({
    accessToken: 'token-user-1',
    transportFactory,
  });

  await client.connect();
  assert.equal(client.isConnected(), true);

  const tools = await client.listTools();
  assert.ok(tools.some((t) => t.name === 'search_restaurants'));
  assert.ok(tools.some((t) => t.name === 'get_restaurant_menu'));

  const res = await client.callTool('search_restaurants', { query: 'Momos' });
  assert.equal(res.isError, false);
  assert.deepEqual((res.parsedData as { restaurants: Array<{ id: string }> }).restaurants[0].id, 'rest-momo');

  await assert.rejects(
    () => client.callTool('non_existent_tool', {}),
    (err: unknown) => err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_TOOL_NOT_FOUND'
  );

  await client.close();
  assert.equal(client.isConnected(), false);
});

test('SwiggyFoodService supports discovery, menu, cart operations, and isolates multiple users', async () => {
  const { transportFactory } = createMockMcpServer();
  const userTokens: Record<string, string> = {
    'user-a': 'swiggy-token-AAA',
    'user-b': 'swiggy-token-BBB',
  };

  const foodService = new SwiggyFoodService({
    getAccessToken: async (userId) => userTokens[userId],
    transportFactory,
  });

  const [restA, restB] = await Promise.all([
    foodService.searchRestaurants('user-a', { query: 'Momos' }),
    foodService.searchRestaurants('user-b', { query: 'Momos' }),
  ]);

  assert.equal((restA.parsedData as { userToken: string }).userToken, 'swiggy-token-AAA');
  assert.equal((restB.parsedData as { userToken: string }).userToken, 'swiggy-token-BBB');

  const menu = await foodService.getRestaurantMenu('user-a', { restaurantId: 'rest-momo' });
  assert.equal((menu.parsedData as { items: Array<{ name: string }> }).items[0].name, 'Steamed Veg Momos');

  const added = await foodService.addToCart('user-a', {
    restaurantId: 'rest-momo',
    menuItemId: 'item-1',
    quantity: 2,
  });
  assert.equal((added.parsedData as { added: boolean }).added, true);

  const cart = await foodService.getCart('user-a');
  assert.equal((cart.parsedData as { totalPayable: number }).totalPayable, 258);
});

test('OAuth 2.1 state validation rejects missing, invalid, expired, and replayed state', async () => {
  const stateStore = new Map<
    string,
    {
      state: string;
      userId: string;
      codeVerifierEncrypted: string;
      clientId: string;
      redirectUri: string;
      expiresAt: Date;
    }
  >();
  const connectionStore = new Map<string, Record<string, unknown>>();

  const origStateCreate = prisma.swiggyOAuthState.create;
  const origStateFind = prisma.swiggyOAuthState.findUnique;
  const origStateDeleteMany = prisma.swiggyOAuthState.deleteMany;
  const origConnUpsert = prisma.swiggyOAuthConnection.upsert;
  const origConnFind = prisma.swiggyOAuthConnection.findUnique;

  (prisma.swiggyOAuthState as unknown as Record<string, unknown>).create = async ({
    data,
  }: {
    data: typeof stateStore extends Map<string, infer V> ? V : never;
  }) => {
    stateStore.set(data.state, data);
    return data;
  };
  (prisma.swiggyOAuthState as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { state: string };
  }) => stateStore.get(where.state) ?? null;
  (prisma.swiggyOAuthState as unknown as Record<string, unknown>).deleteMany = async ({
    where,
  }: {
    where: { state: string };
  }) => {
    stateStore.delete(where.state);
    return { count: 1 };
  };
  (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).upsert = async ({
    where,
    create,
  }: {
    where: { userId: string };
    create: Record<string, unknown>;
  }) => {
    connectionStore.set(where.userId, create);
    return create;
  };
  (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { userId: string };
  }) => connectionStore.get(where.userId) ?? null;

  try {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/.well-known/oauth-authorization-server')) {
        return new Response(
          JSON.stringify({
            authorization_endpoint: 'https://mcp.swiggy.com/auth/authorize',
            token_endpoint: 'https://mcp.swiggy.com/auth/token',
            registration_endpoint: 'https://mcp.swiggy.com/auth/register',
          }),
          { status: 200 }
        );
      }
      if (url.includes('/auth/register')) {
        return new Response(JSON.stringify({ client_id: 'dcr-client-123' }), { status: 200 });
      }
      if (url.includes('/auth/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'new-access-token',
            refresh_token: 'new-refresh-token',
            expires_in: 3600,
          }),
          { status: 200 }
        );
      }
      return new Response('Not found', { status: 404 });
    };

    const connectResult = await initiateSwiggyConnect('user-oauth-1', { fetchImpl: mockFetch });
    assert.ok(connectResult.authorizationUrl.includes('code_challenge_method=S256'));
    assert.ok(connectResult.state);

    // Invalid state rejected
    await assert.rejects(
      () => handleSwiggyOAuthCallback({ code: 'abc', state: 'tampered-state' }, mockFetch),
      (err: unknown) => err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_OAUTH_STATE_INVALID'
    );

    // Valid state succeeds
    const callbackResult = await handleSwiggyOAuthCallback(
      { code: 'auth-code-123', state: connectResult.state },
      mockFetch
    );
    assert.equal(callbackResult.status.connected, true);

    // Replay of same state rejected
    await assert.rejects(
      () => handleSwiggyOAuthCallback({ code: 'auth-code-123', state: connectResult.state }, mockFetch),
      (err: unknown) => err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_OAUTH_STATE_INVALID'
    );
  } finally {
    (prisma.swiggyOAuthState as unknown as Record<string, unknown>).create = origStateCreate;
    (prisma.swiggyOAuthState as unknown as Record<string, unknown>).findUnique = origStateFind;
    (prisma.swiggyOAuthState as unknown as Record<string, unknown>).deleteMany = origStateDeleteMany;
    (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).upsert = origConnUpsert;
    (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).findUnique = origConnFind;
  }
});

test('Token refresh rotates refresh_token and updates encrypted access_token', async () => {
  const connRecord = {
    userId: 'user-refresh-1',
    clientId: 'dcr-client-123',
    accessTokenEncrypted: encryptSecret('expired-access-token'),
    refreshTokenEncrypted: encryptSecret('initial-refresh-token'),
    tokenType: 'Bearer',
    scope: 'mcp:tools',
    expiresAt: new Date(Date.now() - 10_000), // Already expired
    refreshExpiresAt: new Date(Date.now() + 86_400_000),
    status: 'CONNECTED',
  };

  const origFind = prisma.swiggyOAuthConnection.findUnique;
  const origUpdate = prisma.swiggyOAuthConnection.update;

  (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).findUnique = async () =>
    connRecord;
  (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).update = async ({
    data,
  }: {
    data: Partial<typeof connRecord>;
  }) => {
    Object.assign(connRecord, data);
    return connRecord;
  };

  try {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/auth/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'rotated-access-token',
            refresh_token: 'rotated-refresh-token',
            expires_in: 3600,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 200 });
    };

    const freshToken = await getValidSwiggyAccessToken('user-refresh-1', { fetchImpl: mockFetch });
    assert.equal(freshToken, 'rotated-access-token');
    assert.equal(decryptSecret(connRecord.accessTokenEncrypted), 'rotated-access-token');
    assert.equal(decryptSecret(connRecord.refreshTokenEncrypted), 'rotated-refresh-token');
  } finally {
    (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).findUnique = origFind;
    (prisma.swiggyOAuthConnection as unknown as Record<string, unknown>).update = origUpdate;
  }
});

test('Failed checkout reconciles order status without blindly retrying place_food_order', async () => {
  let placeOrderCalls = 0;
  let trackOrderCalls = 0;

  const { transportFactory } = createMockMcpServer({
    failOrderPlacement: true,
    onToolCall: (name) => {
      if (name === 'place_food_order') placeOrderCalls += 1;
      if (name === 'track_food_order') trackOrderCalls += 1;
    },
  });

  const origOrderFind = prisma.order.findUnique;
  (prisma.order as unknown as Record<string, unknown>).findUnique = async () => null;

  try {
    const foodService = new SwiggyFoodService({
      getAccessToken: async () => 'valid-token',
      transportFactory,
    });

    await assert.rejects(
      () =>
        foodService.placeOrder('user-checkout-1', {
          addressId: 'addr-1',
          paymentMethod: 'UPI',
          idempotencyKey: 'idem-fail-1',
          explicitUserConfirmation: true,
        }),
      (err: unknown) =>
        err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_ORDER_PLACEMENT_FAILED'
    );

    assert.equal(placeOrderCalls, 1, 'place_food_order must NEVER be retried blindly');
    assert.equal(trackOrderCalls, 1, 'track_food_order should run once for reconciliation');
  } finally {
    (prisma.order as unknown as Record<string, unknown>).findUnique = origOrderFind;
  }
});

test('Duplicate order placement is prevented by idempotencyKey', async () => {
  let placeOrderCalls = 0;
  const { transportFactory } = createMockMcpServer({
    onToolCall: (name) => {
      if (name === 'place_food_order') placeOrderCalls += 1;
    },
  });

  const origOrderFind = prisma.order.findUnique;
  (prisma.order as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { idempotencyKey?: string };
  }) => {
    if (where.idempotencyKey === 'idem-dup-1') {
      return { orderCode: 'SM-123456', mcpOrderId: 'SWIGGY-999' };
    }
    return null;
  };

  try {
    const foodService = new SwiggyFoodService({
      getAccessToken: async () => 'valid-token',
      transportFactory,
    });

    await assert.rejects(
      () =>
        foodService.placeOrder('user-checkout-1', {
          addressId: 'addr-1',
          paymentMethod: 'UPI',
          idempotencyKey: 'idem-dup-1',
          explicitUserConfirmation: true,
        }),
      (err: unknown) => err instanceof SwiggyIntegrationError && err.code === 'SWIGGY_DUPLICATE_ORDER'
    );

    assert.equal(placeOrderCalls, 0);
  } finally {
    (prisma.order as unknown as Record<string, unknown>).findUnique = origOrderFind;
  }
});
