# Krikbuzz Live

Real-time AI-powered cricket match centre. This repository is **Phase 1: foundation**,
with a working frontend-to-backend connection and starter persistence configuration.

## Prerequisites

- Node.js 22.12+ (22 LTS recommended) and npm
- Git
- Docker Desktop with Docker Compose for PostgreSQL and Redis (once needed)

## Run locally

From the root of the repository:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Express serves http://localhost:4000/api/health
and the web client checks its status through Vite's dev proxy.

The API health route intentionally measures HTTP process liveness, not database
readiness. The foundation can run without Docker.

## Infrastructure setup

Start Docker Desktop, then run:

```sh
npm run infra:up
```

Copy `apps/server/.env.example` to `apps/server/.env` and
`packages/database/.env.example` to `packages/database/.env`. For example, on
PowerShell:

```powershell
Copy-Item apps/server/.env.example apps/server/.env
Copy-Item packages/database/.env.example packages/database/.env
```

On Bash use `cp` in place of `Copy-Item`.

```sh
npm run db:generate
npm run db:migrate
```

Use the development-only PostgreSQL credentials only on your own machine. In
production, supply secure secrets through environment variables and use managed
database/Redis services. Docker data is stored in named volumes.

## Checks

```sh
npm test
npm run build
```

## Current status

- [x] npm workspace monorepo and shared types
- [x] Express health API with JSON contract tests
- [x] React + Tailwind responsive shell with API status
- [x] Docker Compose configuration for PostgreSQL and Redis
- [x] Initial Prisma user model and environment templates
- [ ] Auth, database-backed match engine, simulator and WebSocket replay
- [ ] Predictions, leaderboard, chat and AI
- [ ] Load tests, deployment and bonus features

See [architecture notes](docs/architecture.md) for the next milestones.
