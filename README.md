# Krikbuzz Live

An always-live, simulated T20 cricket match centre. React + TypeScript, Express,
native WebSockets, durable SQLite, and optional Gemini, Redis, and Web Push.

The demo uses fictional players (India vs Australia) and is not an official
score feed. A delivery is generated every 2 seconds and match cycles repeat.
Sequence numbers and global innings IDs never reset when a new cycle starts.

## Start in under a minute

Install Node.js **24 LTS** (Node 22.13+ also supports the SQLite driver) and npm.
Docker, an API key, and database installation are **not required** to run the demo.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. API: http://127.0.0.1:4000/api/health.
The Vite proxy routes both /api and /ws. Sign up in the UI to predict and chat.
The backend automatically creates `apps/server/data/krikbuzz.sqlite`. Keep the
file and its WAL/SHM files together while the server is running. Stop the server
before copying the database. Do not commit it.

## Production-style single-server run

```sh
npm run build
npm start
```

Open http://localhost:4000. Express serves the compiled website, API, WebSocket
and service worker on the same origin. Use this mode for the PWA / offline reload
and push features. For public deployments set NODE_ENV=production, JWT_SECRET,
and DATABASE_PATH on a persistent disk; terminate TLS at your hosting provider.

## Configure optional services

Copy `apps/server/.env.example` to `apps/server/.env` (PowerShell:
`Copy-Item apps/server/.env.example apps/server/.env`; Bash:
`cp apps/server/.env.example apps/server/.env`). The development JWT secret
is generated at first boot and stored in SQLite. In production generate a
separate high-entropy `JWT_SECRET`:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

- **Admin:** set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars) before starting.
  Sign up always creates a fan. Admin login uses the normal /api/auth/login.
  Use a unique address not already registered as a fan. Existing admin
  passwords are not reset by editing env variables.
- **Gemini:** obtain a key from [Google AI Studio](https://aistudio.google.com/apikey).
  Set GEMINI_API_KEY; GEMINI_MODEL is configurable. Set AI_REQUIRED=true to
  reject startup without a key. Without a key, deterministic commentary,
  grounded Q&A and basic local moderation still work. The model is called
  asynchronously on each delivery when enabled and healthy. Moderation fails
  closed (503) if the configured model is unavailable. The UI labels data mode.
  Model choice, API quota, and real-provider performance must be verified
  using your own key. Do not commit keys.
- **Web Push:** set VAPID_SUBJECT to your contact mailto: or HTTPS URL. Run
  `npm run push:keys` and set both VAPID keys. Restart, build, open
  http://localhost:4000 or an HTTPS deployment, sign in, click Wicket alerts
  and grant permission. True push uses the service worker; without VAPID, the
  button falls back to local notifications while the page is open and hidden.
  Voice input depends on browser SpeechRecognition support and mic permission.

## Docker / optional two-hub Redis setup

Copy root `.env.example` to root `.env` and fill JWT_SECRET. Optionally set the
other values. Then:

```sh
docker compose up --build
# For an additional WebSocket/API replica:
docker compose --profile scale up --build
```

Primary: http://localhost:4000. Replica: http://localhost:4001. Redis carries
committed ball, commentary, summary, leaderboard and chat events between hubs.
Only primary runs the simulator. Both containers share a **local** named SQLite
volume on one host and identical JWT secret. Never put SQLite WAL on a network
filesystem or use this setup across hosts. For multi-host deployment replace
SQLite with PostgreSQL; see docs/architecture.md. Docker/real Redis were not
available in the development environment, so the two-hub setup is supplied
with an optional integration test rather than a verified deployment claim.

## API contract

All JSON requests use Content-Type: application/json. Protected endpoints
require Authorization: Bearer <token>.

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /api/health | public | exact {"status":"ok"} |
| POST | /api/auth/signup | public | email, password (8+), name; token, user |
| POST | /api/auth/login | public | email, password; token, user |
| GET | /api/auth/me | fan/admin | user |
| GET | /api/matches | public | {matches:[...]} |
| GET | /api/matches/demo | public | current score + latest balls |
| GET | /api/matches/demo/balls?since=0 | public | every ball after seq, ascending |
| WS | /ws?matchId=demo&since=0 | public read | JSON ball messages + ready/chat/comments/leaderboard |
| POST | /api/matches/demo/predictions | fan/admin | {innings,over,bucket}; one-based over 1–20 |
| GET | /api/matches/demo/predictions | fan/admin | own recent predictions |
| GET | /api/matches/demo/leaderboard | public | live rankings |
| POST | /api/matches/demo/chat | fan/admin | {text}; 422 abuse, 429 limit |
| GET | /api/matches/demo/chat | public | latest approved chat |
| POST | /api/matches/demo/ask | public | {question} → {answer,source} |
| POST | /api/matches/demo/simulate | admin | trigger one delivery |
| GET | /api/matches/demo/summaries | public | innings highlights |
| GET | /api/ai/status | public | whether provider is configured |
| GET | /api/push/config | public | VAPID public key or null |
| POST / DELETE | /api/matches/demo/push | fan/admin | subscribe / unsubscribe |

For predictions read `score.nextPrediction` from the current snapshot or the
latest ball. It is the nearest **unstarted** over, using global innings ID and
one-based over number. Submit exactly those values with bucket "0-5", "6-10",
or "11+". Locked when any delivery (including an extra) begins the over.
Adjacent bucket earns 3, exact earns 10. If an innings ends before the full
predicted over completes, the pending prediction is void.

Each ball contains `type:"ball"`, increasing integer `seq`, authoritative
`score`, delivery fields, and fallback/AI commentary. Later AI output uses
`type:"commentary"` for that seq, not a duplicate ball. `type:"ready"` marks
the end of replay. Keep the last processed seq and reconnect with it.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
# Optional: with a real Redis server running
# PowerShell: $env:REDIS_URL="redis://127.0.0.1:6379"
# Bash: export REDIS_URL=redis://127.0.0.1:6379
npm run test:redis
```

Unit/API tests include 50 simultaneous real WebSockets and ordered reconnect,
prediction settlement, abuse, rate limit, persistence across restarts, legal
overs, auth and role checks, mock-model grounding, and innings summary.
Browser smoke test exercises responsive layout, signup, prediction, chat,
Q&A and full offline reload. Browser installation is required; set
CHROMIUM_PATH to an available executable to override Playwright's browser.
The Redis test requires a real server. CI runs unit/build/browser tests.

## Evaluation access

For evaluation, use **Sign in → Create account** to create your own test fan.
Admin testing uses credentials supplied privately by the deployment owner.
See the [architecture overview](ARCHITECTURE.md) and [demo guide](docs/evaluation.md).

### AI usage

Gemini provides optional commentary, innings summaries, grounded match answers,
and fan chat moderation. Codex assisted with frontend design, implementation,
debugging, and browser verification. The stadium backdrop was generated with
ImageGen. See [test results](docs/test-results.md) for verification and limits.

## Deployment

Use a Node 24 server/container (e.g. a hosting service with persistent disk,
WebSocket upgrades and HTTPS). Build `npm ci && npm run build`, start
`npm start`. Mount a persistent directory for DATABASE_PATH. Set NODE_ENV,
JWT_SECRET, GEMINI_API_KEY, ADMIN credentials, VAPID keys, and REDIS_URL only
as needed. Ensure provider does not sleep while the simulator is expected live.
Expose a single HTTPS origin; configure proxy WebSocket upgrade and long idle
timeouts. Set TRUST_PROXY_HOPS only to the actual number of trusted proxy hops
(if the server is not directly reachable); this preserves per-IP auth/ask limits. Do not deploy this SQLite version on ephemeral/serverless storage.
See docs/architecture.md, docs/evaluation.md and docs/test-results.md for walkthrough,
verification and limits.
