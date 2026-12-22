import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { mapMenuItem } from '../utils/mappers.js';

export async function getUserCart(userId: string) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      session: true,
      items: {
        include: { menuItem: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!cart || !cart.restaurant) {
    return { items: [], restaurantId: null, sessionId: null, subtotal: 0 };
  }

  const items = cart.items.map((entry) => ({
    item: mapMenuItem(entry.menuItem, cart.restaurant!.slug),
    restaurantId: cart.restaurant!.slug,
    restaurantName: cart.restaurant!.name,
    quantity: entry.quantity,
  }));

  const subtotal = cart.items.reduce(
    (sum, entry) => sum + Number(entry.menuItem.price) * entry.quantity,
    0
  );

  return {
    items,
    restaurantId: cart.restaurant.slug,
    sessionId: cart.session?.slug ?? null,
    subtotal,
  };
}

export async function addItemToCart(
  userId: string,
  payload: {
    restaurantId: string; // slug
    menuItemId: string; // slug
    quantity?: number;
    replaceExisting?: boolean;
  }
) {
  const qty = Math.max(1, payload.quantity ?? 1);

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: payload.restaurantId },
  });
  if (!restaurant || !restaurant.isAvailable) {
    throw new AppError('Restaurant not found or unavailable.', 404, 'RESTAURANT_NOT_FOUND');
  }

  const menuItem = await prisma.menuItem.findFirst({
    where: { slug: payload.menuItemId, restaurantId: restaurant.id },
  });
  if (!menuItem || !menuItem.isAvailable) {
    throw new AppError('Menu item not found or unavailable.', 404, 'ITEM_NOT_FOUND');
  }

  const existingCart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: true },
  });

  if (
    existingCart &&
    existingCart.restaurantId &&
    existingCart.restaurantId !== restaurant.id &&
    existingCart.items.length > 0 &&
    !payload.replaceExisting
  ) {
    return {
      conflict: true,
      message: 'Your cart contains items from another restaurant.',
      cart: await getUserCart(userId),
    };
  }

  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({
      where: { userId },
      create: {
        userId,
        restaurantId: restaurant.id,
      },
      update:
        existingCart?.restaurantId !== restaurant.id
          ? { restaurantId: restaurant.id, sessionId: null }
          : {},
    });

    if (existingCart && existingCart.restaurantId !== restaurant.id) {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    const existingItem = await tx.cartItem.findUnique({
      where: { cartId_menuItemId: { cartId: cart.id, menuItemId: menuItem.id } },
    });

    if (existingItem) {
      await tx.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: existingItem.quantity + qty, unitPrice: menuItem.price },
      });
    } else {
      await tx.cartItem.create({
        data: {
          cartId: cart.id,
          menuItemId: menuItem.id,
          quantity: qty,
          unitPrice: menuItem.price,
        },
      });
    }
  });

  return {
    conflict: false,
    cart: await getUserCart(userId),
  };
}

export async function updateCartItemQuantity(userId: string, menuItemSlug: string, delta: number) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: { menuItem: true } } },
  });

  if (!cart) {
    return getUserCart(userId);
  }

  const target = cart.items.find((i) => i.menuItem.slug === menuItemSlug);
  if (!target) {
    return getUserCart(userId);
  }

  const nextQty = target.quantity + delta;
  if (nextQty <= 0) {
    await prisma.cartItem.delete({ where: { id: target.id } });
  } else {
    await prisma.cartItem.update({
      where: { id: target.id },
      data: { quantity: nextQty, unitPrice: target.menuItem.price },
    });
  }

  return getUserCart(userId);
}

export async function clearUserCart(userId: string) {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (cart) {
    await prisma.$transaction([
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
      prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null, sessionId: null } }),
    ]);
  }
  return { items: [], restaurantId: null, sessionId: null, subtotal: 0 };
}
