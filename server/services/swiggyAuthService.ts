import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { prisma } from '../config/prisma.js';
import { cacheDelete, cacheGetJson, cacheSetJson } from '../config/redis.js';
import { SwiggyIntegrationError } from '../integrations/swiggy/errors.js';
import { decryptSecret, encryptSecret, generateOAuthState, generatePkcePair } from '../utils/crypto.js';

const OAUTH_STATE_TTL_SECONDS = 600; // 10 minutes
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000; // 5 minutes
const DCR_CACHE_KEY = 'smartmatch:swiggy:oauth:dcr_client';

export interface OAuthMetadata {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint?: string;
  revocation_endpoint?: string;
}

export interface SwiggyTokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  refresh_expires_in?: number;
  scope?: string;
}

export interface SwiggyConnectionStatus {
  connected: boolean;
  status: 'CONNECTED' | 'EXPIRED' | 'REVOKED' | 'DISCONNECTED' | 'ERROR';
  scope: string | null;
  expiresAt: string | null;
  lastRefreshedAt: string | null;
  lastUsedAt: string | null;
  lastError: string | null;
}

export type FetchFn = typeof fetch;

let cachedMetadata: OAuthMetadata | null = null;
const refreshInFlight = new Map<string, Promise<string>>();

function getDefaultMetadata(): OAuthMetadata {
  const base = env.SWIGGY_OAUTH_BASE_URL.replace(/\/+$/, '');
  return {
    authorization_endpoint: `${base}/auth/authorize`,
    token_endpoint: `${base}/auth/token`,
    registration_endpoint: `${base}/auth/register`,
    revocation_endpoint: `${base}/auth/logout`,
  };
}

/**
 * Discovers OAuth 2.1 Authorization Server metadata (RFC 8414),
 * falling back to Swiggy's documented /auth/* endpoints.
 */
export async function getOAuthMetadata(fetchImpl: FetchFn = fetch): Promise<OAuthMetadata> {
  if (cachedMetadata) return cachedMetadata;

  const base = env.SWIGGY_OAUTH_BASE_URL.replace(/\/+$/, '');
  const defaults = getDefaultMetadata();

  try {
    const res = await fetchImpl(`${base}/.well-known/oauth-authorization-server`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<OAuthMetadata>;
      cachedMetadata = {
        authorization_endpoint: data.authorization_endpoint ?? defaults.authorization_endpoint,
        token_endpoint: data.token_endpoint ?? defaults.token_endpoint,
        registration_endpoint: data.registration_endpoint ?? defaults.registration_endpoint,
        revocation_endpoint: data.revocation_endpoint ?? defaults.revocation_endpoint,
      };
      return cachedMetadata;
    }
  } catch (err) {
    logger.debug({ err }, 'Swiggy OAuth metadata discovery fell back to default endpoints');
  }

  cachedMetadata = defaults;
  return cachedMetadata;
}

/**
 * Resolves the OAuth client_id, using SWIGGY_OAUTH_CLIENT_ID if configured
 * or Dynamic Client Registration (RFC 7591) via POST /auth/register.
 */
export async function resolveOAuthClientId(
  redirectUri: string,
  fetchImpl: FetchFn = fetch
): Promise<string> {
  if (env.SWIGGY_OAUTH_CLIENT_ID && env.SWIGGY_OAUTH_CLIENT_ID.trim().length > 0) {
    return env.SWIGGY_OAUTH_CLIENT_ID.trim();
  }

  const cached = await cacheGetJson<{ clientId: string; redirectUri: string }>(DCR_CACHE_KEY);
  if (cached && cached.redirectUri === redirectUri && cached.clientId) {
    return cached.clientId;
  }

  const metadata = await getOAuthMetadata(fetchImpl);
  const regEndpoint = metadata.registration_endpoint;
  if (!regEndpoint) {
    throw new SwiggyIntegrationError(
      'Swiggy OAuth client_id is not configured and dynamic client registration endpoint is unavailable.',
      500,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  let res: Response;
  try {
    res = await fetchImpl(regEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_name: 'Swiggy SmartMatch',
        redirect_uris: [redirectUri],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      }),
    });
  } catch (err) {
    throw new SwiggyIntegrationError(
      `Failed to reach Swiggy Dynamic Client Registration: ${(err as Error).message}`,
      502,
      'SWIGGY_MCP_CONNECTION_ERROR'
    );
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new SwiggyIntegrationError(
      `Swiggy Dynamic Client Registration failed (${res.status}): ${bodyText || res.statusText}`,
      502,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  const data = (await res.json()) as { client_id?: string };
  if (!data.client_id) {
    throw new SwiggyIntegrationError(
      'Swiggy Dynamic Client Registration response did not include client_id.',
      502,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  await cacheSetJson(DCR_CACHE_KEY, { clientId: data.client_id, redirectUri }, 86400);
  return data.client_id;
}

/**
 * Initiates Swiggy OAuth 2.1 + PKCE authorization flow for a SmartMatch user.
 */
export async function initiateSwiggyConnect(
  userId: string,
  options?: { redirectUri?: string; fetchImpl?: FetchFn }
): Promise<{ authorizationUrl: string; state: string; expiresAt: string }> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const redirectUri = options?.redirectUri ?? env.SWIGGY_OAUTH_REDIRECT_URI;
  const clientId = await resolveOAuthClientId(redirectUri, fetchImpl);
  const metadata = await getOAuthMetadata(fetchImpl);

  const { codeVerifier, codeChallenge, codeChallengeMethod } = generatePkcePair();
  const state = generateOAuthState();
  const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_SECONDS * 1000);
  const codeVerifierEncrypted = encryptSecret(codeVerifier);

  await prisma.swiggyOAuthState.create({
    data: {
      state,
      userId,
      codeVerifierEncrypted,
      clientId,
      redirectUri,
      expiresAt,
    },
  });

  await cacheSetJson(
    `smartmatch:swiggy:oauth:state:${state}`,
    { userId, codeVerifierEncrypted, clientId, redirectUri, expiresAt: expiresAt.toISOString() },
    OAUTH_STATE_TTL_SECONDS
  );

  const authUrl = new URL(metadata.authorization_endpoint);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', codeChallengeMethod);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('scope', env.SWIGGY_OAUTH_SCOPES);

  return {
    authorizationUrl: authUrl.toString(),
    state,
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Handles the OAuth 2.1 callback: validates CSRF state, exchanges code + PKCE verifier,
 * and stores encrypted access + refresh tokens for the SmartMatch user.
 */
export async function handleSwiggyOAuthCallback(
  params: { code?: string; state?: string; error?: string; errorDescription?: string },
  fetchImpl: FetchFn = fetch
): Promise<{ userId: string; status: SwiggyConnectionStatus }> {
  if (params.error) {
    throw new SwiggyIntegrationError(
      `Swiggy authorization denied: ${params.errorDescription || params.error}`,
      400,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  if (!params.state || !params.code) {
    throw new SwiggyIntegrationError(
      'Missing required OAuth callback parameters (code and state).',
      400,
      'SWIGGY_OAUTH_STATE_INVALID'
    );
  }

  const stateCacheKey = `smartmatch:swiggy:oauth:state:${params.state}`;
  const dbState = await prisma.swiggyOAuthState.findUnique({ where: { state: params.state } });
  const cachedState = dbState
    ? null
    : await cacheGetJson<{
        userId: string;
        codeVerifierEncrypted: string;
        clientId: string;
        redirectUri: string;
        expiresAt: string;
      }>(stateCacheKey);

  const stateRecord = dbState ?? cachedState;

  if (!stateRecord) {
    throw new SwiggyIntegrationError(
      'Invalid or already-used OAuth state parameter.',
      400,
      'SWIGGY_OAUTH_STATE_INVALID'
    );
  }

  // Consume state immediately to prevent replay attacks
  await Promise.all([
    prisma.swiggyOAuthState.deleteMany({ where: { state: params.state } }),
    cacheDelete(stateCacheKey),
  ]);

  const expiresAtDate =
    stateRecord.expiresAt instanceof Date ? stateRecord.expiresAt : new Date(stateRecord.expiresAt);
  if (expiresAtDate.getTime() < Date.now()) {
    throw new SwiggyIntegrationError(
      'OAuth state has expired. Please start the Swiggy connection again.',
      400,
      'SWIGGY_OAUTH_STATE_INVALID'
    );
  }

  const codeVerifier = decryptSecret(stateRecord.codeVerifierEncrypted);
  const metadata = await getOAuthMetadata(fetchImpl);

  const tokenBody = new URLSearchParams({
    grant_type: 'authorization_code',
    code: params.code,
    redirect_uri: stateRecord.redirectUri,
    client_id: stateRecord.clientId,
    code_verifier: codeVerifier,
  });

  if (env.SWIGGY_OAUTH_CLIENT_SECRET) {
    tokenBody.set('client_secret', env.SWIGGY_OAUTH_CLIENT_SECRET);
  }

  let res: Response;
  try {
    res = await fetchImpl(metadata.token_endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: tokenBody.toString(),
    });
  } catch (err) {
    throw new SwiggyIntegrationError(
      `Failed to contact Swiggy token endpoint: ${(err as Error).message}`,
      502,
      'SWIGGY_MCP_CONNECTION_ERROR'
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new SwiggyIntegrationError(
      `Swiggy token exchange failed (${res.status}): ${errText || res.statusText}`,
      400,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  const tokens = (await res.json()) as SwiggyTokenResponse;
  if (!tokens.access_token) {
    throw new SwiggyIntegrationError(
      'Swiggy token endpoint did not return an access_token.',
      502,
      'SWIGGY_OAUTH_EXCHANGE_FAILED'
    );
  }

  const now = Date.now();
  const accessExpiresAt = tokens.expires_in
    ? new Date(now + tokens.expires_in * 1000)
    : new Date(now + 5 * 24 * 60 * 60 * 1000); // Documented default ~5 days
  const refreshExpiresAt = tokens.refresh_expires_in
    ? new Date(now + tokens.refresh_expires_in * 1000)
    : tokens.refresh_token
      ? new Date(now + 30 * 24 * 60 * 60 * 1000) // Documented default ~30 days
      : null;

  await prisma.swiggyOAuthConnection.upsert({
    where: { userId: stateRecord.userId },
    create: {
      userId: stateRecord.userId,
      clientId: stateRecord.clientId,
      accessTokenEncrypted: encryptSecret(tokens.access_token),
      refreshTokenEncrypted: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
      tokenType: tokens.token_type ?? 'Bearer',
      scope: tokens.scope ?? env.SWIGGY_OAUTH_SCOPES,
      expiresAt: accessExpiresAt,
      refreshExpiresAt,
      status: 'CONNECTED',
      lastRefreshedAt: new Date(),
      lastError: null,
    },
    update: {
      clientId: stateRecord.clientId,
      accessTokenEncrypted: encryptSecret(tokens.access_token),
      refreshTokenEncrypted: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
      tokenType: tokens.token_type ?? 'Bearer',
      scope: tokens.scope ?? env.SWIGGY_OAUTH_SCOPES,
      expiresAt: accessExpiresAt,
      refreshExpiresAt,
      status: 'CONNECTED',
      lastRefreshedAt: new Date(),
      lastError: null,
    },
  });

  const status = await getSwiggyConnectionStatus(stateRecord.userId);
  return { userId: stateRecord.userId, status };
}

/**
 * Returns non-sensitive Swiggy connection metadata for the authenticated SmartMatch user.
 */
export async function getSwiggyConnectionStatus(userId: string): Promise<SwiggyConnectionStatus> {
  const conn = await prisma.swiggyOAuthConnection.findUnique({
    where: { userId },
    select: {
      status: true,
      scope: true,
      expiresAt: true,
      lastRefreshedAt: true,
      lastUsedAt: true,
      lastError: true,
    },
  });

  if (!conn) {
    return {
      connected: false,
      status: 'DISCONNECTED',
      scope: null,
      expiresAt: null,
      lastRefreshedAt: null,
      lastUsedAt: null,
      lastError: null,
    };
  }

  return {
    connected: conn.status === 'CONNECTED',
    status: conn.status as SwiggyConnectionStatus['status'],
    scope: conn.scope,
    expiresAt: conn.expiresAt?.toISOString() ?? null,
    lastRefreshedAt: conn.lastRefreshedAt?.toISOString() ?? null,
    lastUsedAt: conn.lastUsedAt?.toISOString() ?? null,
    lastError: conn.lastError,
  };
}

/**
 * Disconnects the user's Swiggy account, attempting best-effort token revocation
 * and removing stored encrypted credentials.
 */
export async function disconnectSwiggyAccount(
  userId: string,
  fetchImpl: FetchFn = fetch
): Promise<SwiggyConnectionStatus> {
  const conn = await prisma.swiggyOAuthConnection.findUnique({ where: { userId } });
  if (conn) {
    try {
      const accessToken = decryptSecret(conn.accessTokenEncrypted);
      const metadata = await getOAuthMetadata(fetchImpl);
      if (metadata.revocation_endpoint) {
        await fetchImpl(metadata.revocation_endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
        }).catch(() => undefined);
      }
    } catch {
      // Best-effort revocation; proceed with local deletion
    }

    await prisma.swiggyOAuthConnection.delete({ where: { userId } });
  }

  return getSwiggyConnectionStatus(userId);
}

/**
 * Retrieves a valid decrypted Swiggy access token for a user,
 * automatically refreshing (with refresh-token rotation) when expired or near expiry.
 */
export async function getValidSwiggyAccessToken(
  userId: string,
  options?: { forceRefresh?: boolean; fetchImpl?: FetchFn }
): Promise<string> {
  const conn = await prisma.swiggyOAuthConnection.findUnique({ where: { userId } });
  if (!conn || conn.status === 'REVOKED') {
    throw new SwiggyIntegrationError(
      'Swiggy account is not connected. Please connect your Swiggy account first.',
      401,
      'SWIGGY_NOT_CONNECTED'
    );
  }

  const isExpiringSoon =
    conn.expiresAt !== null && conn.expiresAt.getTime() - Date.now() <= TOKEN_REFRESH_BUFFER_MS;

  if (!options?.forceRefresh && conn.status === 'CONNECTED' && !isExpiringSoon) {
    await prisma.swiggyOAuthConnection
      .update({
        where: { userId },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => undefined);
    return decryptSecret(conn.accessTokenEncrypted);
  }

  if (!conn.refreshTokenEncrypted) {
    await prisma.swiggyOAuthConnection.update({
      where: { userId },
      data: { status: 'EXPIRED', lastError: 'Access token expired and no refresh token is stored.' },
    });
    throw new SwiggyIntegrationError(
      'Swiggy session expired. Please reconnect your Swiggy account.',
      401,
      'SWIGGY_TOKEN_EXPIRED'
    );
  }

  // Deduplicate concurrent refresh calls per user to protect rotated refresh tokens
  const existingRefresh = refreshInFlight.get(userId);
  if (existingRefresh) {
    return existingRefresh;
  }

  const refreshPromise = refreshUserTokenInternal(userId, options?.fetchImpl ?? fetch).finally(() => {
    refreshInFlight.delete(userId);
  });
  refreshInFlight.set(userId, refreshPromise);
  return refreshPromise;
}

async function refreshUserTokenInternal(userId: string, fetchImpl: FetchFn): Promise<string> {
  const conn = await prisma.swiggyOAuthConnection.findUnique({ where: { userId } });
  if (!conn || !conn.refreshTokenEncrypted) {
    throw new SwiggyIntegrationError(
      'Swiggy refresh token unavailable. Please reconnect your Swiggy account.',
      401,
      'SWIGGY_REFRESH_FAILED'
    );
  }

  if (conn.refreshExpiresAt && conn.refreshExpiresAt.getTime() < Date.now()) {
    await prisma.swiggyOAuthConnection.update({
      where: { userId },
      data: { status: 'EXPIRED', lastError: 'Refresh token expired.' },
    });
    throw new SwiggyIntegrationError(
      'Swiggy refresh token expired. Please reconnect your Swiggy account.',
      401,
      'SWIGGY_REFRESH_FAILED'
    );
  }

  const refreshToken = decryptSecret(conn.refreshTokenEncrypted);
  const metadata = await getOAuthMetadata(fetchImpl);

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: conn.clientId,
  });
  if (env.SWIGGY_OAUTH_CLIENT_SECRET) {
    body.set('client_secret', env.SWIGGY_OAUTH_CLIENT_SECRET);
  }

  let res: Response;
  try {
    res = await fetchImpl(metadata.token_endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: body.toString(),
    });
  } catch (err) {
    throw new SwiggyIntegrationError(
      `Failed to reach Swiggy token refresh endpoint: ${(err as Error).message}`,
      502,
      'SWIGGY_MCP_CONNECTION_ERROR',
      { retryable: true }
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    await prisma.swiggyOAuthConnection.update({
      where: { userId },
      data: {
        status: 'EXPIRED',
        lastError: `Token refresh failed (${res.status}): ${errText || res.statusText}`,
      },
    });
    throw new SwiggyIntegrationError(
      'Swiggy session refresh failed. Please reconnect your Swiggy account.',
      401,
      'SWIGGY_REFRESH_FAILED'
    );
  }

  const tokens = (await res.json()) as SwiggyTokenResponse;
  if (!tokens.access_token) {
    throw new SwiggyIntegrationError(
      'Swiggy refresh response missing access_token.',
      502,
      'SWIGGY_REFRESH_FAILED'
    );
  }

  const now = Date.now();
  const nextAccessExpiresAt = tokens.expires_in
    ? new Date(now + tokens.expires_in * 1000)
    : new Date(now + 5 * 24 * 60 * 60 * 1000);
  const nextRefreshExpiresAt = tokens.refresh_expires_in
    ? new Date(now + tokens.refresh_expires_in * 1000)
    : conn.refreshExpiresAt;

  // Handle refresh-token rotation: always persist the newly issued refresh_token if provided
  const nextRefreshEncrypted = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : conn.refreshTokenEncrypted;

  await prisma.swiggyOAuthConnection.update({
    where: { userId },
    data: {
      accessTokenEncrypted: encryptSecret(tokens.access_token),
      refreshTokenEncrypted: nextRefreshEncrypted,
      tokenType: tokens.token_type ?? conn.tokenType,
      scope: tokens.scope ?? conn.scope,
      expiresAt: nextAccessExpiresAt,
      refreshExpiresAt: nextRefreshExpiresAt,
      status: 'CONNECTED',
      lastRefreshedAt: new Date(),
      lastUsedAt: new Date(),
      lastError: null,
    },
  });

  return tokens.access_token;
}
