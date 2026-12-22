import { Router } from 'express';
import { z } from 'zod';
import {
  AUTH_COOKIE_NAME,
  authenticate,
  getAuthCookieOptions,
} from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  changePassword,
  completeOnboarding,
  getStudentProfile,
  loginStudent,
  registerStudent,
  requestPasswordReset,
  resetPasswordWithToken,
  updateStudentProfile,
} from '../services/authService.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  campusId: z.string().min(1).optional(),
  hostel: z.string().min(2).max(80).optional(),
  year: z.string().max(60).optional(),
  preferredBudget: z.number().min(50).max(2000).optional(),
  vegOnly: z.boolean().optional(),
  favoriteCategories: z.array(z.string()).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(6).max(100),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  campusId: z.string().min(1).optional(),
  hostel: z.string().min(2).max(80).optional(),
  year: z.string().max(60).optional(),
  preferredBudget: z.number().min(50).max(2000).optional(),
  vegOnly: z.boolean().optional(),
  favoriteCategories: z.array(z.string()).optional(),
});

const onboardingSchema = z.object({
  campusId: z.string().min(1),
  hostel: z.string().min(2).max(80),
  year: z.string().max(60).optional(),
  preferredBudget: z.number().min(50).max(2000).optional(),
  vegOnly: z.boolean().optional(),
  favoriteCategories: z.array(z.string()).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

router.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const result = await registerStudent(req.body);
    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.status(201).json({ success: true, data: result });
  })
);

router.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await loginStudent(req.body);
    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.json({ success: true, data: result });
  })
);

router.post(
  '/logout',
  asyncHandler(async (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
    res.json({ success: true, data: { loggedOut: true } });
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await requestPasswordReset(req.body.email);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    await resetPasswordWithToken(req.body.token, req.body.password);
    res.json({ success: true, data: { reset: true } });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const profile = await getStudentProfile(req.user!.userId);
    res.json({ success: true, data: { user: profile } });
  })
);

router.patch(
  '/profile',
  authenticate,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const profile = await updateStudentProfile(req.user!.userId, req.body);
    res.json({ success: true, data: { user: profile } });
  })
);

router.post(
  '/onboarding',
  authenticate,
  validate({ body: onboardingSchema }),
  asyncHandler(async (req, res) => {
    const profile = await completeOnboarding(req.user!.userId, req.body);
    res.json({ success: true, data: { user: profile } });
  })
);

router.post(
  '/change-password',
  authenticate,
  authRateLimiter,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await changePassword(req.user!.userId, req.body.currentPassword, req.body.newPassword);
    res.json({ success: true, data: { changed: true } });
  })
);

export default router;
