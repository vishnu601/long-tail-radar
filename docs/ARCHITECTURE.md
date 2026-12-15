# Architecture — Long-Tail Radar

## Overview diagram

```mermaid
flowchart LR
  Browser -->|GET /, /pool/:addr, /embed/:addr| NextApp[Next.js App Router]
  NextApp -->|server components call| APIRoutes[app/api/* route handlers]
  APIRoutes --> Cache[lib/cache.ts TTL cache in-memory + JSON file]
  Cache -->|miss or stale| CGClient[lib/coingecko.ts]
  CGClient -->|DEMO_MODE=1 or no key| Snapshot[data/demo-snapshot/*.json]
  CGClient -->|DEMO_MODE=0, has key| CoinGecko[(CoinGecko Demo API\nonchain/networks/solana/*)]
  APIRoutes --> RiskEngine[lib/risk.ts]
  APIRoutes --> ImageGen["app/api/card/[address] ImageResponse"]
  Browser -.localStorage watchlist.-> Browser
```

## Repo layout

```
/app
  page.tsx                   radar table (reads cached /api/pools/new)
  pool/[address]/page.tsx    pool detail: flag breakdown + OHLCV sparkline
  embed/[address]/page.tsx   embeddable widget (no nav chrome, permissive
                              frame headers via next.config.ts)
  watchlist/page.tsx         client component, localStorage pin/unpin
  api/pools/new/route.ts         GET -> cached new_pools(solana)
  api/pools/[address]/route.ts   GET -> cached pool detail + computed flags
  api/pools/[address]/ohlcv/route.ts  GET -> cached OHLCV or {unavailable:true}
  api/card/[address]/route.tsx   GET -> ImageResponse (PNG risk card)
/lib
  coingecko.ts         fetch wrapper: base URL, auth header, rate-limit guard
  cache.ts             TTL in-memory cache + on-disk JSON read/write
  risk.ts              risk flag computation + plain-English templates
  types.ts             shared types (Pool, RiskFlag, RiskResult, Candle)
  demoSnapshot.ts      loads /data/demo-snapshot/*.json when DEMO_MODE=1
                       (or no key present)
/data/demo-snapshot/   recorded real API responses (new_pools.json,
                        per-pool detail + OHLCV JSON files)
/scripts
  smoke.sh             curls the demo path end to end against a running build
  check-dexes.ts       one-off live sanity check for network/DEX ids
/.env.example
```

## The 6 risk flags (`lib/risk.ts`)

`computeRisk(pool, cohort)` is a pure function — no I/O — called for every
pool, every time. It returns an overall `score` (Low/Medium/High) plus all
6 flags with `triggered`, `severity`, and a plain-English `message` that
includes the raw numbers it was computed from:

1. **`thin_liquidity`** — liquidity below $5k (high) / $20k (medium).
2. **`young_pool`** — pool age under 1h (high) / 6h (medium).
3. **`volume_anomaly`** — 24h volume more than 10x liquidity.
4. **`extreme_volatility`** — 24h price move beyond 50% (high) / 20% (medium).
5. **`fdv_overhang`** — FDV more than 100x liquidity.
6. **`liquidity_vs_cohort`** — the differentiator. Instead of a fixed
   dollar threshold, it compares this pool's `liquidityUsd / fdvUsd` ratio
   against the same ratio computed for every *other* pool in the same
   `new_pools` page (the "cohort"), and triggers when the pool sits in the
   bottom quartile of that cohort. This makes the flag self-calibrating to
   current market conditions rather than a number picked once at design
   time — and it costs zero extra API calls, since the cohort data is
   already fetched for the radar list. This flag is meant to lead the
   flag-breakdown card and the risk-card headline when triggered, since it
   is the one hardest for a generic fixed-threshold dashboard to clone.

The other 5 flags use fixed, documented thresholds and serve as supporting
evidence alongside the cohort-relative flag.

## Caching strategy

- Single-flight pattern per cache key in `lib/cache.ts`: concurrent requests
  for the same key await one in-flight fetch rather than duplicating it.
- TTLs: `new_pools` list = 60s; pool detail = 180s; OHLCV = 300s; `dexes`
  list fetched once at process start and cached to disk for the run.
- No background refresh on a timer — only lazy, on first request past TTL —
  so idle time costs zero API calls.
- Design budget assumes the conservative, unverified 30 calls/min figure
  for the Demo plan (see `.forge/RULES.md` §7), not the possibly-higher
  100/min figure from CoinGecko's pricing page.
- `DEMO_MODE=1` bypasses the network entirely and reads
  `data/demo-snapshot/*.json`, so rehearsal and recording never spend quota.

## DEMO_MODE fallback chain

Three ways the app ends up serving recorded snapshot data instead of a live
call, in order of precedence:

1. **Explicit `DEMO_MODE=1`** in `.env` — always serves the snapshot.
2. **Auto-fallback when no `COINGECKO_API_KEY` is present** at runtime, even
   with `DEMO_MODE` unset or `0` — verified behavior (`.forge/STATE.md`
   Phase P4), safer than the hackathon's required minimum.
3. **Per-pool cohort synthesis** — the original snapshot only shipped full
   `pool-<address>.json` / `ohlcv-<address>.json` detail files for 3 of the
   20 pools in `new_pools.json`; clicking any of the other 17 rows 502'd
   with a leaked filesystem path. This was caught by the D2 judge panel
   (both critics independently found/flagged it — see `.forge/DECISIONS.md`
   D2) and fixed: the pool-detail and card routes now synthesize a
   plausible detail/OHLCV response for any pool missing a dedicated
   snapshot file, computed from the data already present in the cohort's
   `new_pools.json` entry, instead of throwing. Every page also now shows a
   "Demo data — recorded CoinGecko snapshot (not live)" badge whenever
   snapshot data is being served, which was the other D2 consensus fix
   (disclosure, not just correctness).

One known minor quirk, not fixed (logged, not blocking): `/` is statically
prerendered, so its badge is baked in at build time rather than resolved
per-request like the two dynamic routes; it self-corrects after the
client-side fetch resolves in any real browser.
