import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import {
  getRestaurantAlternatives,
  switchCartToAlternativeWithConsent,
} from '../services/alternativesService.js';
import {
  getRestaurantBySlug,
  getRestaurantMenu,
  listRestaurants,
} from '../services/restaurantService.js';

const router = Router();

const switchSchema = z.object({
  targetRestaurantSlug: z.string().min(1),
  itemMappings: z
    .array(
      z.object({
        originalItemId: z.string().min(1),
        suggestedItemId: z.string().min(1),
      })
    )
    .default([]),
  targetDropSlug: z.string().optional(),
  sourceSessionSlug: z.string().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { category, query, maxBudget, vegOnly } = req.query;
    const restaurants = await listRestaurants({
      category: typeof category === 'string' ? category : undefined,
      query: typeof query === 'string' ? query : undefined,
      maxBudget: typeof maxBudget === 'string' ? Number(maxBudget) : undefined,
      vegOnly: vegOnly === 'true',
    });
    res.json({ success: true, data: { restaurants } });
  })
);

router.post(
  '/switch',
  authenticate,
  validate({ body: switchSchema }),
  asyncHandler(async (req, res) => {
    const cart = await switchCartToAlternativeWithConsent(req.user!.userId, req.body);
    res.json({ success: true, data: { cart } });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const restaurant = await getRestaurantBySlug(req.params.slug);
    res.json({ success: true, data: { restaurant } });
  })
);

router.get(
  '/:slug/menu',
  asyncHandler(async (req, res) => {
    const menu = await getRestaurantMenu(req.params.slug);
    res.json({ success: true, data: menu });
  })
);

router.get(
  '/:slug/alternatives',
  asyncHandler(async (req, res) => {
    const { campusId, vegOnly, maxBudget } = req.query;
    const alternatives = await getRestaurantAlternatives(req.params.slug, {
      campusSlug: typeof campusId === 'string' ? campusId : undefined,
      vegOnly: vegOnly === 'true',
      maxBudget: typeof maxBudget === 'string' ? Number(maxBudget) : undefined,
    });
    res.json({ success: true, data: { alternatives } });
  })
);

export default router;
