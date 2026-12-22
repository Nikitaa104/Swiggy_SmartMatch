import crypto from 'crypto';
import { MatchingEventType, OrderMode, PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { swiggyMcpAdapter } from '../adapters/swiggyMcpAdapter.js';
import { swiggyFoodService } from './swiggyFoodService.js';
import { enqueueOrderProcessingJob } from '../queues/orderProcessing.queue.js';
import { mapMenuItem, mapOrderToRecord } from '../utils/mappers.js';

export async function listUserOrders(userId: string) {
  const orders = await prisma.order.findMany({
    where: { userId },
    include: { restaurant: true, campus: true, session: true },
    orderBy: { createdAt: 'desc' },
  });
  return orders.map(mapOrderToRecord);
}

export async function placeSimulatedOrder(
  userId: string,
  payload: {
    mode: 'group' | 'individual';
    paymentMethod: string;
    sessionSlug?: string;
    idempotencyKey?: string;
    useSwiggyMcp?: boolean;
    swiggyAddressId?: string;
    explicitConfirmation?: boolean;
  }
) {
  // Idempotent check
  if (payload.idempotencyKey) {
    const existing = await prisma.order.findUnique({
      where: { idempotencyKey: payload.idempotencyKey },
      include: { restaurant: true, campus: true, session: true },
    });
    if (existing) {
      return mapOrderToRecord(existing);
    }
  }

  let mcpOrderId: string | null = null;
  let mcpTrackUrl: string | null = null;
  let mcpSource: 'swiggy-mcp' | 'local-mock-adapter' = 'local-mock-adapter';

  if (payload.useSwiggyMcp) {
    if (!payload.explicitConfirmation) {
      throw new AppError(
        'Explicit user confirmation is required before placing a live Swiggy MCP order.',
        400,
        'EXPLICIT_CONFIRMATION_REQUIRED'
      );
    }
    const idempotencyKey = payload.idempotencyKey ?? crypto.randomUUID();
    payload.idempotencyKey = idempotencyKey;

    const mcpPlacement = await swiggyFoodService.placeOrder(userId, {
      addressId: payload.swiggyAddressId,
      paymentMethod: payload.paymentMethod,
      idempotencyKey,
      explicitUserConfirmation: true,
    });
    const parsed = (mcpPlacement.parsedData ?? {}) as Record<string, unknown>;
    mcpOrderId =
      typeof parsed.orderId === 'string'
        ? parsed.orderId
        : typeof parsed.order_id === 'string'
          ? parsed.order_id
          : null;
    mcpTrackUrl = typeof parsed.trackUrl === 'string' ? parsed.trackUrl : null;
    mcpSource = 'swiggy-mcp';
  }

  const order = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      include: { campus: true },
    });
    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        restaurant: true,
        session: true,
        items: { include: { menuItem: true } },
      },
    });

    if (!cart || !cart.restaurant || cart.items.length === 0) {
      throw new AppError('Your cart is empty.', 400, 'EMPTY_CART');
    }

    const availability = await swiggyMcpAdapter.checkRestaurantAvailability(
      cart.restaurant.slug,
      cart.items.map((i) => i.menuItem.slug),
      userId
    );

    if (!availability.isAvailable) {
      throw new AppError('Restaurant is currently unavailable.', 409, 'RESTAURANT_UNAVAILABLE');
    }

    if (availability.unavailableItemSlugs.length > 0) {
      throw new AppError(
        `Some items are unavailable: ${availability.unavailableItemSlugs.join(', ')}`,
        409,
        'ITEMS_UNAVAILABLE'
      );
    }

    const session = payload.sessionSlug
      ? await tx.matchingSession.findUnique({ where: { slug: payload.sessionSlug } })
      : cart.session;

    // Authoritative price recalculation
    const subtotal = cart.items.reduce(
      (sum, entry) => sum + Number(entry.menuItem.price) * entry.quantity,
      0
    );

    const isGroup = payload.mode === 'group';
    const deliveryFeeSolo = session ? Number(session.deliveryFeeSolo) : 49;
    const deliveryFee = isGroup ? (session ? Number(session.deliveryFeeGroup) : 12) : deliveryFeeSolo;
    const platformFee = 6;
    const discountPct = isGroup ? (session ? session.groupDiscountPercent : 15) : 0;
    const groupDiscount = isGroup ? Math.round((subtotal * discountPct) / 100) : 0;
    const deliverySaved = isGroup ? Math.max(0, deliveryFeeSolo - deliveryFee) : 0;
    const confirmedSavings = groupDiscount + deliverySaved;
    const totalPayable = Math.max(0, subtotal + deliveryFee + platformFee - groupDiscount);

    const itemsSnapshot = cart.items.map((entry) => ({
      item: mapMenuItem(entry.menuItem, cart.restaurant!.slug),
      restaurantId: cart.restaurant!.slug,
      restaurantName: cart.restaurant!.name,
      quantity: entry.quantity,
    }));

    const orderCode = `SM-${Math.floor(100000 + Math.random() * 899999)}`;

    const created = await tx.order.create({
      data: {
        orderCode,
        userId: user.id,
        restaurantId: cart.restaurant.id,
        campusId: user.campusId,
        sessionId: isGroup ? session?.id ?? null : null,
        orderMode: isGroup ? OrderMode.GROUP : OrderMode.INDIVIDUAL,
        subtotal,
        deliveryFee,
        platformFee,
        groupDiscount,
        confirmedSavings,
        totalPayable,
        paymentMethod: payload.paymentMethod,
        paymentStatus: PaymentStatus.SIMULATED_PAID,
        etaMinutes: cart.restaurant.deliveryMinutes + (isGroup ? 2 : 0),
        itemsSnapshot: itemsSnapshot as unknown as Prisma.InputJsonValue,
        idempotencyKey: payload.idempotencyKey ?? null,
        mcpOrderId,
        mcpTrackUrl,
        mcpSource,
        mcpCheckoutState: mcpSource === 'swiggy-mcp' ? 'CONFIRMED' : null,
      },
      include: { restaurant: true, campus: true, session: true },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        totalSaved: { increment: confirmedSavings },
        ordersCompleted: { increment: 1 },
      },
    });

    if (session && isGroup) {
      await tx.matchingHistory.create({
        data: {
          sessionId: session.id,
          userId: user.id,
          eventType: MatchingEventType.ORDER_PLACED,
          details: { orderCode, totalPayable, confirmedSavings },
        },
      });
    }

    return created;
  });

  await enqueueOrderProcessingJob({
    orderId: order.id,
    orderCode: order.orderCode,
    userId,
    sessionSlug: order.session?.slug,
    campusSlug: order.campus.slug,
  });

  return mapOrderToRecord(order);
}
