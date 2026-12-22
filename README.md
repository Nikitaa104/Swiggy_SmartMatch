<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/b538ced2-698e-4384-9c07-e2157c22f552

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Configure `.env` from `.env.example` (set `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, and `SWIGGY_TOKEN_ENCRYPTION_KEY`)
3. Run database migrations & seed:
   `npx prisma migrate dev`
   `npm run prisma:seed`
4. Run unit & mocked MCP integration tests:
   `npm run test:unit`
   `npm run lint:server`
5. Run the app:
   `npm run dev`

For Swiggy Food MCP OAuth 2.1 + PKCE setup and API details, see [docs/SWIGGY_MCP_INTEGRATION.md](docs/SWIGGY_MCP_INTEGRATION.md).
