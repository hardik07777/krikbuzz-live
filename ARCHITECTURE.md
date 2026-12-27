# Krikbuzz Live architecture

```mermaid
flowchart LR
  Browser[React match centre] <-->|REST and WebSocket| API[Express]
  Simulator[T20 simulator] --> API
  API --> DB[(SQLite)]
  API --> AI[Optional Gemini]
  API --> Redis[Optional Redis fan-out]
  API --> Push[Optional Web Push]
```

The SQLite database stores users, match state, ordered deliveries, predictions,
chat, and push subscriptions. The browser reconnects with its last delivery
sequence so the server can replay missed events. The service worker caches the
app shell and the browser retains its last score for offline viewing.

A single Express process serves the frontend and API from the same HTTPS
origin. SQLite keeps the demo portable and needs a persistent local volume.
Redis can distribute events across processes on one host. A multi-host setup
would require a shared database such as PostgreSQL. Without Gemini, the app
uses deterministic commentary, grounded Q&A, and basic local moderation.

See [the architecture walkthrough](docs/architecture.md) for storage and
realtime details, and [the demo guide](docs/evaluation.md) for test flows.
