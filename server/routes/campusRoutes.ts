import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { listCampuses } from '../services/campusService.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const campuses = await listCampuses();
    res.json({ success: true, data: { campuses } });
  })
);

export default router;
