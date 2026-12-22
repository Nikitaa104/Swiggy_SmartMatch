import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { listUserOrders, placeSimulatedOrder } from '../services/orderService.js';

const router = Router();

const createOrderSchema = z.object({
  mode: z.enum(['group', 'individual']),
  paymentMethod: z.string().min(2).max(80),
  sessionSlug: z.string().optional(),
  idempotencyKey: z.string().max(128).optional(),
  useSwiggyMcp: z.boolean().optional(),
  swiggyAddressId: z.string().max(128).optional(),
  explicitConfirmation: z.boolean().optional(),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orders = await listUserOrders(req.user!.userId);
    res.json({ success: true, data: { orders } });
  })
);

router.post(
  '/',
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    const headerKey = req.headers['idempotency-key'];
    const idempotencyKey =
      req.body.idempotencyKey || (typeof headerKey === 'string' ? headerKey : undefined);

    const order = await placeSimulatedOrder(req.user!.userId, {
      ...req.body,
      idempotencyKey,
    });
    res.status(201).json({ success: true, data: { order } });
  })
);

export default router;
