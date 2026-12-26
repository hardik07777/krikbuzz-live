# Architecture and walkthrough

## Data flow

```text
 React mobile/desktop  <-- JSON REST --> Express API (auth, prediction, chat, ask)
         |                                  |
         +------ native WebSocket -------- Hub
                                            ^
 Simulator (2s) -> SQLite transaction ------+--- optional Redis Pub/Sub -> hub 2
                   | balls + match snapshot + prediction settlement
                   | durable monotonic sequence per match
                   +--> bounded async AI queue -> update commentary by seq
                   +--> async Web Push (wickets)
```

The development version intentionally uses Node's SQLite driver instead of the
Phase 1 PostgreSQL/Prisma scaffold to be runnable with no Docker. WAL plus
BEGIN IMMEDIATE gives an atomic single-writer transaction. SQLite is a local
persistent database, not a distributed DB. The Redis profile supports two
local processes sharing the same database path; only one starts the simulation.

## Reconnect, ordering and consistency

Every delivery inserts a row keyed (match_id, seq), updates the authoritative
score and settles predictions in a single transaction. Publishing occurs after
commit. Cursor is the last **processed** seq. Server first registers the peer in
replay mode, queries stored events after the cursor in pages of 200, and yields
between pages. Live ball broadcasts are skipped for replaying peers because all
new events are durable in the DB and will be picked up by subsequent pages.
When a query returns no rows, replay switches to live synchronously within the
same event-loop turn and emits ready. The client deduplicates and reconnects on
a gap. Redis-delivered out-of-order/gapped broadcasts trigger another replay.
WS heartbeats remove dead connections; slow peers are closed at a 2 MiB send
buffer threshold and can resume with their cursor. Chat and other transient
views refresh on ready. The PWA stores the most recent score/balls locally.

## Score and predictions

The simulator has 20 overs, 10 wickets and a second-innings target. Wides and
no-balls add runs but do not advance legal balls. Run rate = runs * 6 / legal
balls (0 at zero legal balls). Over notation is quotient.remainder, not a
decimal. Strike switches on odd batter runs and at over end. The demo models
simple wides/no-balls, ordinary bowler wickets and no run-outs/free-hit details.
The players are fictional and data is simulated. An innings closes on 120
legal balls, 10 wickets, or chase success. New innings IDs and ball sequences
are globally increasing; a new cycle starts after the second innings.

Prediction uniqueness is enforced by UNIQUE(match,user,innings,over) and a
transaction checks the current nearest unstarted over. The first delivery locks
the over even if it is illegal. Settlement is in the delivery transaction and
includes all extras; full overs score 10/3/0. Incomplete final overs are void.

## Grounding and AI failure

Official score and cricket statistics are computed in code from stored facts.
The API never forwards generated prose/numbers as authoritative answers: it
maps supported questions to fact IDs; Gemini verifies the chosen fact, and the
server returns the exact computed answer. Unknown or off-match requests are
refused. For commentary, the model chooses between two valid delivery-specific
sentences, validated by exact membership. Invalid responses cannot change the
score or publish fabricated commentary. That is more conservative than free
form generation. Innings summaries have three deterministic highlights, which
the model can order; every returned highlight must be one of the original
three. Commentary is persisted with a truthful source. The live feed immediately
contains a deterministic line. A bounded two-worker queue uses timeouts and
falls back if overloaded/unavailable; real LLM quotas determine AI coverage.

Chat requires auth; sliding-window attempts are persisted and checked atomically.
Basic local checks catch obvious abuse before model review. Model receives only
message text, with an allow/block JSON contract; if configured and unreachable,
request fails closed. Without the key, the basic rule-based filter is not
comprehensive AI moderation. The demo has no default admin credentials.
Passwords are salted scrypt hashes, JWT HS256 signatures/expiry are checked,
and users' roles are read from the database, never trusted from the client.

## At 100,000 fans

The first constraints are open sockets, event-loop fan-out and outbound network,
not the simulator. If a ball JSON is 2 KB every 2 seconds, 100k fans requires
roughly 100 MB/s (800 Mbps) of payload before TCP/TLS overhead, and many socket
buffers. Measure connection count, buffer growth, p95/p99 publish-to-receive time,
CPU, memory and reconnect rate. Slow clients should reconnect from durable seq.

Next architecture: managed PostgreSQL partitioned by match, transaction/outbox
for durable publication, one simulator leader (distributed lease), Redis Pub/Sub
or a durable stream for cross-host delivery, multiple stateless WS gateways,
load balancer with idle timeout, regional edge fan-out, caching/rate limiting,
and independent bounded workers for AI/push. Pub/Sub is not a durable queue;
sequence-based database replay repairs gaps. Use Redis atomic rate limits and
shared auth keys for multi-host deployment. Retention, partitioning, archival,
observability, stress tests and disaster recovery remain production work.
