# Swiggy Food MCP Integration Guide

SmartMatch integrates with Swiggy's official **Model Context Protocol (MCP) Food Server** (`https://mcp.swiggy.com/food`) using `@modelcontextprotocol/sdk` and **Streamable HTTP** transport, authenticated per student via **OAuth 2.1 with PKCE (S256)**.

> **Important:** Swiggy Food MCP operates on individual authenticated user accounts. SmartMatch's group formation, matching, and coordination remain application-owned, while each participant connects their own Swiggy account and explicitly confirms their own checkout.

---

## 1. Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `SWIGGY_MCP_FOOD_URL` | No | `https://mcp.swiggy.com/food` | Official Swiggy Food MCP Streamable HTTP endpoint |
| `SWIGGY_OAUTH_BASE_URL` | No | `https://mcp.swiggy.com` | Swiggy OAuth 2.1 authorization server base URL |
| `SWIGGY_OAUTH_CLIENT_ID` | No | `""` | Pre-registered OAuth client ID (leave empty to use Dynamic Client Registration via `POST /auth/register`) |
| `SWIGGY_OAUTH_CLIENT_SECRET` | No | `""` | Optional client secret if issued by Swiggy |
| `SWIGGY_OAUTH_REDIRECT_URI` | Yes (prod) | `http://localhost:4000/api/swiggy/auth/callback` | Exact-match OAuth callback URL |
| `SWIGGY_OAUTH_SCOPES` | No | `mcp:tools` | Requested OAuth scopes |
| `SWIGGY_TOKEN_ENCRYPTION_KEY` | **Yes (prod)** | `dev-only-...` | 32+ character secret used for AES-256-GCM encryption of Swiggy tokens at rest |

---

## 2. API Endpoints

### Swiggy OAuth 2.1 (`/api/swiggy/auth`)
- `POST /api/swiggy/auth/connect` *(Authenticated)* — Generates PKCE (`S256`) + CSRF `state`, registers client if needed, and returns `{ authorizationUrl, state, expiresAt }`.
- `GET /api/swiggy/auth/callback` *(Public OAuth redirect)* — Validates `state` (single-use, 10-minute TTL), exchanges `code` + `code_verifier`, encrypts tokens at rest in `SwiggyOAuthConnection`, and redirects to frontend (or returns JSON when `?format=json` / `Accept: application/json`).
- `GET /api/swiggy/auth/status` *(Authenticated)* — Returns `{ connected, status, scope, expiresAt, lastRefreshedAt, lastUsedAt, lastError }`. Never exposes tokens.
- `POST /api/swiggy/auth/disconnect` *(Authenticated)* — Revokes session via `/auth/logout` (best-effort) and deletes stored credentials.

### Swiggy Food MCP (`/api/swiggy/food`, Authenticated)
All endpoints dynamically discover tools via `tools/list` and execute them via `tools/call`:
- `GET /api/swiggy/food/tools` — Lists live discovered tools from Swiggy Food MCP.
- `GET /api/swiggy/food/addresses` — Retrieves saved delivery addresses.
- `GET /api/swiggy/food/restaurants/search?q=...` — Searches restaurants.
- `GET /api/swiggy/food/restaurants/:restaurantId` — Fetches restaurant details.
- `GET /api/swiggy/food/restaurants/:restaurantId/menu` — Fetches paginated restaurant menu.
- `GET /api/swiggy/food/cart` — Retrieves the user's Swiggy food cart.
- `POST /api/swiggy/food/cart/items` — Adds items to the user's Swiggy cart.
- `DELETE /api/swiggy/food/cart` — Clears the user's Swiggy cart.
- `GET /api/swiggy/food/cart/coupons` — Fetches available coupons.
- `POST /api/swiggy/food/cart/coupons` — Applies a coupon code.
- `GET /api/swiggy/food/cart/bill` — Reviews bill/pricing breakdown.
- `GET /api/swiggy/food/orders/track?orderId=...` — Tracks active Swiggy orders.

### SmartMatch Order Checkout (`POST /api/orders`)
- Pass `useSwiggyMcp: true`, `explicitConfirmation: true`, `swiggyAddressId`, and `idempotencyKey` (or `Idempotency-Key` header) to place an individual Swiggy order after explicit participant confirmation.
- Failed order-placement calls are **never blindly retried**; instead SmartMatch reconciles via `trackOrder` and requires explicit user verification.

---

## 3. Developer Access & Production Requirements
- **Local Development**: `http://localhost` redirect URIs are supported by Swiggy MCP; Dynamic Client Registration (`POST /auth/register`) is automatic.
- **Production**: Submit your application and allowlist your exact HTTPS `SWIGGY_OAUTH_REDIRECT_URI` with Swiggy Builders Club. Set a strong `SWIGGY_TOKEN_ENCRYPTION_KEY` and `JWT_SECRET`.

---

## 4. Local Testing
Run automated unit & mocked MCP integration tests (no real Swiggy orders are placed):
```bash
npm run test:unit
npm run lint:server
```
