import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import {
  findCompatibleDeliveryZones,
  findNearbyRestaurants,
  findNearbySessions,
  getCampusDemandAnalytics,
  isValidCoordinates,
} from '../services/geospatialService.js';

const router = Router();

const coordsQuerySchema = z.object({
  lat: z.coerce.number(),
  lng: z.coerce.number(),
  radius: z.coerce.number().min(100).max(50000).optional(),
  category: z.string().optional(),
});

router.get(
  '/sessions',
  validate({ query: coordsQuerySchema }),
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = req.query.radius ? Number(req.query.radius) : 3000;

    if (!isValidCoordinates(lat, lng)) {
      throw new AppError('Invalid latitude or longitude coordinates.', 400, 'INVALID_COORDINATES');
    }

    const sessions = await findNearbySessions({
      latitude: lat,
      longitude: lng,
      radiusMeters: radius,
    });
    res.json({ success: true, data: { sessions } });
  })
);

router.get(
  '/restaurants',
  validate({ query: coordsQuerySchema }),
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = req.query.radius ? Number(req.query.radius) : 5000;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;

    if (!isValidCoordinates(lat, lng)) {
      throw new AppError('Invalid latitude or longitude coordinates.', 400, 'INVALID_COORDINATES');
    }

    const restaurants = await findNearbyRestaurants({
      latitude: lat,
      longitude: lng,
      radiusMeters: radius,
      category,
    });
    res.json({ success: true, data: { restaurants } });
  })
);

router.get(
  '/zones',
  validate({ query: coordsQuerySchema }),
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = req.query.radius ? Number(req.query.radius) : 3000;

    if (!isValidCoordinates(lat, lng)) {
      throw new AppError('Invalid latitude or longitude coordinates.', 400, 'INVALID_COORDINATES');
    }

    const zones = await findCompatibleDeliveryZones({
      latitude: lat,
      longitude: lng,
      radiusMeters: radius,
    });
    res.json({ success: true, data: { zones } });
  })
);

router.get(
  '/demand',
  asyncHandler(async (_req, res) => {
    const analytics = await getCampusDemandAnalytics();
    res.json({ success: true, data: analytics });
  })
);

export default router;
