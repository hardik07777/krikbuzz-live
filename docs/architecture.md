# Architecture

A modular monolith with one HTTP server for REST and the future native WebSocket
hub. The Vite development server proxies both /api and /ws to the backend.

- `apps/web`: React, Tailwind, TypeScript.
- `apps/server`: Express, Zod configuration, HTTP server.
- `packages/shared`: TypeScript contracts consumed by both applications.
- `packages/database`: initial Prisma schema targeting PostgreSQL.
- Docker Compose config for local PostgreSQL and Redis.

## Next implementation milestones

1. Auth, password hashing, JWT, server-owned roles and database integration.
2. Persist every delivery and update the scoreboard in one transaction.
3. Reconnect: subscribe/buffer, read all events beyond the last sequence, then
   drain buffered events in order and deduplicate before switching to live mode.
4. Predict the next over with transactional locking and uniqueness.
5. Chat moderation, rate limits and realtime publication.
6. Asynchronous commentary and fact-grounded Q&A.
7. Contract tests and 50-client latency/reconnect load tests, then deployment.

The health endpoint is implemented. Other routes, the simulator and the WebSocket
hub are planned, not operational. No AI provider is configured yet.
