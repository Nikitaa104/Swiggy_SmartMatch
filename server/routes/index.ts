import { Router } from 'express';
import authRoutes from './authRoutes.js';
import campusRoutes from './campusRoutes.js';
import restaurantRoutes from './restaurantRoutes.js';
import sessionRoutes from './sessionRoutes.js';
import cartRoutes from './cartRoutes.js';
import orderRoutes from './orderRoutes.js';
import geoRoutes from './geoRoutes.js';
import swiggyAuthRoutes from './swiggyAuthRoutes.js';
import swiggyFoodRoutes from './swiggyFoodRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      service: 'swiggy-smartmatch-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/campuses', campusRoutes);
router.use('/restaurants', restaurantRoutes);
router.use('/sessions', sessionRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/geo', geoRoutes);
router.use('/swiggy/auth', swiggyAuthRoutes);
router.use('/swiggy/food', swiggyFoodRoutes);

export default router;
