# Validation results (local workspace)

- Node.js 24.24.0, TypeScript build, React/Vite production bundle: PASS.
- Backend: 13 tests passed, 0 failed.
- 50 concurrently connected native WebSocket clients: last observed fan-out
  completed in 11.7 ms on the final local test. The test asserts under 1 second.
- Reconnect: replayed 206 deliveries with continuous ordered sequence numbers
  (including deliveries produced while the client was reconnecting).
- Persistence: DB reopened after shutdown; users, previous JWT secret, score,
  chat, predictions and monotonic sequence survived.
- Cricket engine: legal overs, extras, wicket count, run rate, both innings, rollover.
- Authentication, server roles, prediction duplicate/lock/settlement and chat controls.
- AI: injected deterministic model doubles verified strict output checks,
  asynchronous commentary and model moderation; real Gemini calls NOT run.
- Browser: headless Chromium desktop (1440px) and mobile (390px). Signup, live score,
  prediction submission, chat send, Q&A, mobile tabs, no horizontal overflow,
  full service-worker offline reload and online reconnection passed; zero page errors.
- VAPID key generation CLI works; real push delivery and browser microphone access
  were not tested.
- Docker/Redis unavailable here; optional Redis two-hub test and Compose config
  are included but have not been executed with a real Redis server.
- No public deployment created. Local performance is not an Internet SLA.
