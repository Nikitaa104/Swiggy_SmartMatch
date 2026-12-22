import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { swiggyFoodService } from '../services/swiggyFoodService.js';

const router = Router();

router.use(authenticate);

const addToCartSchema = z.object({
  restaurantId: z.string().min(1),
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
  addressId: z.string().optional(),
});

const applyCouponSchema = z.object({
  couponCode: z.string().min(1).max(64),
});

router.get(
  '/tools',
  asyncHandler(async (req, res) => {
    const tools = await swiggyFoodService.discoverTools(req.user!.userId);
    res.json({ success: true, data: { tools } });
  })
);

router.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const page = typeof req.query.page === 'string' ? Number(req.query.page) || 1 : 1;
    const result = await swiggyFoodService.getAddresses(req.user!.userId, page);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/restaurants/search',
  asyncHandler(async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : undefined;
    const result = await swiggyFoodService.searchRestaurants(req.user!.userId, {
      query,
      addressId,
    });
    res.json({ success: true, data: result });
  })
);

router.get(
  '/restaurants/:restaurantId',
  asyncHandler(async (req, res) => {
    const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : undefined;
    const result = await swiggyFoodService.getRestaurantDetails(req.user!.userId, {
      restaurantId: req.params.restaurantId,
      addressId,
    });
    res.json({ success: true, data: result });
  })
);

router.get(
  '/restaurants/:restaurantId/menu',
  asyncHandler(async (req, res) => {
    const page = typeof req.query.page === 'string' ? Number(req.query.page) || 1 : 1;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const result = await swiggyFoodService.getRestaurantMenu(req.user!.userId, {
      restaurantId: req.params.restaurantId,
      page,
      query,
    });
    res.json({ success: true, data: result });
  })
);

router.get(
  '/cart',
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.getCart(req.user!.userId);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/cart/items',
  validate({ body: addToCartSchema }),
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.addToCart(req.user!.userId, req.body);
    res.json({ success: true, data: result });
  })
);

router.delete(
  '/cart',
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.clearCart(req.user!.userId);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/cart/coupons',
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.getCoupons(req.user!.userId);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/cart/coupons',
  validate({ body: applyCouponSchema }),
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.applyCoupon(req.user!.userId, req.body.couponCode);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/cart/bill',
  asyncHandler(async (req, res) => {
    const result = await swiggyFoodService.reviewBill(req.user!.userId);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/orders/track',
  asyncHandler(async (req, res) => {
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : undefined;
    const result = await swiggyFoodService.trackOrder(req.user!.userId, { orderId });
    res.json({ success: true, data: result });
  })
);

export default router;
