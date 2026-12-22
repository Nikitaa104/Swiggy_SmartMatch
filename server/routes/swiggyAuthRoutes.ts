import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  disconnectSwiggyAccount,
  getSwiggyConnectionStatus,
  handleSwiggyOAuthCallback,
  initiateSwiggyConnect,
} from '../services/swiggyAuthService.js';

const router = Router();

const connectBodySchema = z.object({
  redirectUri: z.string().url().optional(),
});

/**
 * Starts Swiggy OAuth 2.1 + PKCE flow for the authenticated SmartMatch student.
 */
router.post(
  '/connect',
  authenticate,
  authRateLimiter,
  validate({ body: connectBodySchema }),
  asyncHandler(async (req, res) => {
    const result = await initiateSwiggyConnect(req.user!.userId, {
      redirectUri: req.body?.redirectUri,
    });
    res.json({ success: true, data: result });
  })
);

/**
 * OAuth 2.1 callback endpoint called by Swiggy after student login & consent.
 * Validates state, exchanges authorization code + PKCE verifier, and redirects or returns JSON.
 */
router.get(
  '/callback',
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const error = typeof req.query.error === 'string' ? req.query.error : undefined;
    const errorDescription =
      typeof req.query.error_description === 'string' ? req.query.error_description : undefined;

    const result = await handleSwiggyOAuthCallback({ code, state, error, errorDescription });

    if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
      res.json({ success: true, data: { status: result.status } });
      return;
    }

    const frontendOrigin = env.CORS_ORIGIN.split(',')[0]?.trim() || 'http://localhost:3000';
    const redirectUrl = new URL('/profile', frontendOrigin);
    redirectUrl.searchParams.set('swiggy', 'connected');
    res.redirect(302, redirectUrl.toString());
  })
);

/**
 * Returns the authenticated student's Swiggy connection status (never exposes tokens).
 */
router.get(
  '/status',
  authenticate,
  asyncHandler(async (req, res) => {
    const status = await getSwiggyConnectionStatus(req.user!.userId);
    res.json({ success: true, data: { swiggy: status } });
  })
);

/**
 * Disconnects the student's Swiggy account and revokes stored tokens.
 */
router.post(
  '/disconnect',
  authenticate,
  asyncHandler(async (req, res) => {
    const status = await disconnectSwiggyAccount(req.user!.userId);
    res.json({ success: true, data: { swiggy: status } });
  })
);

export default router;
