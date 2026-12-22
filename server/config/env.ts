import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev-only-smartmatch-jwt-secret-change-in-prod'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  SWIGGY_MCP_URL: z.string().optional(),
  SWIGGY_MCP_API_KEY: z.string().optional(),
  SWIGGY_MCP_FOOD_URL: z.string().url().default('https://mcp.swiggy.com/food'),
  SWIGGY_OAUTH_BASE_URL: z.string().url().default('https://mcp.swiggy.com'),
  SWIGGY_OAUTH_CLIENT_ID: z.string().optional(),
  SWIGGY_OAUTH_CLIENT_SECRET: z.string().optional(),
  SWIGGY_OAUTH_REDIRECT_URI: z
    .string()
    .url()
    .default('http://localhost:4000/api/swiggy/auth/callback'),
  SWIGGY_OAUTH_SCOPES: z.string().default('mcp:tools'),
  SWIGGY_TOKEN_ENCRYPTION_KEY: z
    .string()
    .min(32, 'SWIGGY_TOKEN_ENCRYPTION_KEY must be at least 32 characters')
    .default('dev-only-swiggy-token-encryption-key-32b'),
  APP_URL: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().url().default('http://localhost:3000')
  ),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only-')) {
  console.error('❌ JWT_SECRET must be explicitly set in production');
  process.exit(1);
}

if (env.NODE_ENV === 'production' && env.SWIGGY_TOKEN_ENCRYPTION_KEY.startsWith('dev-only-')) {
  console.error('❌ SWIGGY_TOKEN_ENCRYPTION_KEY must be explicitly set in production');
  process.exit(1);
}
