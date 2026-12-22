import { Router } from 'express';
import { SessionStatus } from '@prisma/client';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { prisma } from '../config/prisma.js';
import { emitToCampus, emitToSession } from '../sockets/index.js';
import { mapSessionToFoodDrop } from '../utils/mappers.js';
import {
  confirmParticipation,
  createSession,
  extendSessionTimer,
  getSessionBySlug,
  joinSession,
  leaveSession,
  listSessions,
} from '../services/matchingService.js';
import { cancelWithoutCharge, getRescuePlan } from '../services/rescueService.js';

const router = Router();

const createSessionSchema = z.object({
  title: z.string().min(2).max(100),
  restaurantId: z.string().min(1),
  campusId: z.string().min(1).optional(),
  requiredParticipants: z.number().int().min(2).max(10).default(4),
  budgetCap: z.number().min(50).max(2000).default(200),
  durationMinutes: z.number().int().min(1).max(60).default(5),
  note: z.string().max(240).optional(),
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { campusId, restaurantId, status, category } = req.query;
    const sessions = await listSessions(
      {
        campusId: typeof campusId === 'string' ? campusId : undefined,
        restaurantId: typeof restaurantId === 'string' ? restaurantId : undefined,
        status: typeof status === 'string' ? status : undefined,
        category: typeof category === 'string' ? category : undefined,
      },
      req.user?.userId
    );
    res.json({ success: true, data: { sessions } });
  })
);

router.get(
  '/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const session = await getSessionBySlug(req.params.slug, req.user?.userId);
    res.json({ success: true, data: { session } });
  })
);

router.post(
  '/',
  authenticate,
  validate({ body: createSessionSchema }),
  asyncHandler(async (req, res) => {
    const session = await createSession(req.user!.userId, req.body);
    res.status(201).json({ success: true, data: { session } });
  })
);

router.post(
  '/:slug/join',
  authenticate,
  asyncHandler(async (req, res) => {
    const session = await joinSession(req.user!.userId, req.params.slug);
    res.json({ success: true, data: { session } });
  })
);

router.post(
  '/:slug/leave',
  authenticate,
  asyncHandler(async (req, res) => {
    const session = await leaveSession(req.user!.userId, req.params.slug);
    res.json({ success: true, data: { session } });
  })
);

router.post(
  '/:slug/confirm',
  authenticate,
  asyncHandler(async (req, res) => {
    const session = await confirmParticipation(req.user!.userId, req.params.slug);
    res.json({ success: true, data: { session } });
  })
);

router.post(
  '/:slug/extend',
  authenticate,
  asyncHandler(async (req, res) => {
    const extraSeconds =
      typeof req.body?.extraSeconds === 'number' ? req.body.extraSeconds : 240;
    const session = await extendSessionTimer(req.user!.userId, req.params.slug, extraSeconds);
    res.json({ success: true, data: { session } });
  })
);

router.post(
  '/:slug/finding-alternatives',
  authenticate,
  asyncHandler(async (req, res) => {
    const existing = await prisma.matchingSession.findUnique({
      where: { slug: req.params.slug },
      include: { campus: true },
    });
    if (!existing) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');

    const updated = await prisma.matchingSession.update({
      where: { id: existing.id },
      data: { status: SessionStatus.FINDING_ALTERNATIVES, version: { increment: 1 } },
      include: {
        restaurant: true,
        campus: true,
        participants: { include: { user: true } },
      },
    });
    const mapped = mapSessionToFoodDrop(updated, req.user?.userId);
    emitToSession(updated.slug, 'session:updated', mapped);
    emitToCampus(updated.campus.slug, 'session:updated', mapped);
    res.json({ success: true, data: { session: mapped } });
  })
);

router.get(
  '/:slug/rescue',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const rescue = await getRescuePlan(req.params.slug, req.user?.userId);
    res.json({ success: true, data: rescue });
  })
);

router.post(
  '/:slug/rescue/cancel',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await cancelWithoutCharge(req.user!.userId, req.params.slug);
    res.json({ success: true, data: result });
  })
);

export default router;
