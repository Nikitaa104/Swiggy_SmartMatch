# Swiggy SmartMatch — Backend, PostGIS & BullMQ Guide

## Architecture Overview

**Core Principle:**
- **PostGIS** determines *WHERE* compatible groups and restaurants exist (`geography(Point, 4326)`, `ST_DWithin`, `ST_Distance`, GiST spatial indexes).
- **SmartMatch** determines *WHICH* group is the best match (geographical eligibility gate + deterministic 7-factor weighted compatibility scoring).
- **BullMQ** manages *WHAT HAPPENS* asynchronously via 5 independent queues & workers (`group-expiry`, `group-rescue`, `notifications`, `restaurant-sync`, `order-processing`).
- **Socket.IO + Redis Adapter/Emitter** communicates *WHAT IS HAPPENING* in real time across API and worker processes.

## Docker Infrastructure (PostgreSQL + PostGIS & Redis)

Start PostgreSQL (with PostGIS) and Redis:
```bash
docker compose up -d
```

Stop the infrastructure:
```bash
docker compose down
```

Check health:
```bash
docker compose ps
```

## Environment Variables

Copy `.env.example` to `.env`:
```env
NODE_ENV=development
PORT=4000
CORS_ORIGIN=http://localhost:3000
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/swiggy_smartmatch?schema=public"
REDIS_URL="redis://127.0.0.1:6379"
JWT_SECRET="replace-with-a-strong-secret-at-least-32-chars"
JWT_EXPIRES_IN="7d"
SWIGGY_MCP_URL=""
SWIGGY_MCP_API_KEY=""
```

## Setup & Run Commands

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Generate Prisma client
npm run prisma:generate

# 3. Apply PostgreSQL + PostGIS migrations (enables PostGIS & creates GiST indexes)
npm run prisma:migrate

# 4. Seed campuses, restaurants, menus, demo students, and geospatial sessions
npm run prisma:seed

# 5. Start API server, BullMQ worker process, and Vite frontend together
npm run dev

# Or run each process independently:
npm run dev:server
npm run dev:worker
npm run dev:client
```

Demo student credentials (after seeding):
- Email: `nikita.p@oistcampus.edu.in`
- Password: `password123`

## BullMQ Queues & Workers (`server/queues/`, `server/workers/`)

| Queue | Producer Trigger | Worker Behavior |
|---|---|---|
| `group-expiry` | `createSession`, `extendSessionTimer` (delayed job) | Verifies latest DB status; exits if `GROUP_CONFIRMED`/`CONFIRMING` or timer extended; otherwise transitions to `EXPIRED`, emits `group:expired`, and enqueues `group-rescue`. |
| `group-rescue` | `group-expiry` worker | Uses PostGIS `ST_DWithin` + compatibility scoring to rank active groups & alternative restaurants, saves `RescuePlan` in PostgreSQL, emits `group:rescue_started` & `group:alternatives_found`. |
| `notifications` | Session/rescue/order lifecycle | Persists `InAppNotification` in PostgreSQL and publishes to `user:<id>` / `session:<slug>` / `campus:<slug>` rooms. |
| `restaurant-sync` | Periodic / on-demand refresh | Refreshes restaurant availability via `swiggyMcpAdapter` with rate-limiting (`limiter: { max: 5, duration: 10000 }`) and invalidates Redis cache. |
| `order-processing` | `placeSimulatedOrder` | Transitions `PLACED` -> `PREPARING` and enqueues `ORDER_STATUS_CHANGED` notification. |

## PostGIS Geospatial Endpoints (`/api/geo`)

- `GET /api/geo/sessions?lat=23.2491&lng=77.5021&radius=3000` — Active matching sessions within radius, ordered by `ST_Distance`
- `GET /api/geo/restaurants?lat=23.2491&lng=77.5021&radius=5000&category=Burgers` — Available restaurants within radius
- `GET /api/geo/zones?lat=23.2491&lng=77.5021&radius=3000` — Compatible campus delivery zones
- `GET /api/geo/demand` — Aggregated campus zone demand, popular restaurants, and peak hours (no individual student coordinates exposed)

## Socket.IO Events

- `group:created`, `group:joined`, `group:updated`, `group:almost_full`, `group:confirmed`, `group:expired`, `group:rescue_started`, `group:alternatives_found`
- `notification:new`, `notification:broadcast`
- Backwards-compatible aliases: `session:created`, `session:updated`, `session:confirming`, `session:confirmed`, `session:expired`, `session:rescue`, `alternatives:available`

## Testing

```bash
# Run deterministic unit tests (compatibility scoring, geographical eligibility, coordinate validation)
npm run test:unit

# Typecheck & build both frontend and backend
npm run lint
npm run lint:server
npm run build
npm run build:server
```
