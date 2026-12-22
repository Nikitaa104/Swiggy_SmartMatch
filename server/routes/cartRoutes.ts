import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import {
  addItemToCart,
  clearUserCart,
  getUserCart,
  updateCartItemQuantity,
} from '../services/cartService.js';

const router = Router();

const addItemSchema = z.object({
  restaurantId: z.string().min(1),
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).optional(),
  replaceExisting: z.boolean().optional(),
});

const updateQuantitySchema = z.object({
  delta: z.number().int().min(-20).max(20),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getUserCart(req.user!.userId);
    res.json({ success: true, data: cart });
  })
);

router.post(
  '/items',
  validate({ body: addItemSchema }),
  asyncHandler(async (req, res) => {
    const result = await addItemToCart(req.user!.userId, req.body);
    res.status(result.conflict ? 409 : 200).json({
      success: !result.conflict,
      data: result,
    });
  })
);

router.patch(
  '/items/:menuItemSlug',
  validate({ body: updateQuantitySchema }),
  asyncHandler(async (req, res) => {
    const cart = await updateCartItemQuantity(
      req.user!.userId,
      req.params.menuItemSlug,
      req.body.delta
    );
    res.json({ success: true, data: cart });
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await clearUserCart(req.user!.userId);
    res.json({ success: true, data: cart });
  })
);

export default router;
