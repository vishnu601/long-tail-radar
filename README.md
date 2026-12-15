# Long-Tail Radar

**Long-Tail Radar scores brand-new Solana pools for risk, using CoinGecko's
on-chain pool data plus a direct Solana RPC check of each token's mint and
freeze authority. Every verdict is explained in plain English and is a
one-click shareable card or embeddable widget.**

Built for the Superteam x CoinGecko "Long Tail" hackathon, **Analytics, Data
& Media** track.

Target user: a Solana trader scanning new pools who wants a quick "is this one
obviously sketchy, and why?" read, and a crypto writer who wants a clean card
or widget to drop into a post.

> Not financial advice. Risk flags are explainable heuristics, not
> predictions. Data by [CoinGecko API](https://www.coingecko.com/en/api).

## Features

- **Radar** (`/`): the newest Solana pools from CoinGecko, each with a
  Low/Medium/High badge and a one-line reason. Sort by risk, age or liquidity.
- **Pool detail** (`/pool/[address]`): all 7 risk flags with the raw numbers
  behind each, a link to how each threshold was chosen, and a 24h price
  sparkline (or a "no chart available" state if OHLCV is unavailable).
- **Solana authority check**: flag 7 reads the token mint on Solana and shows
  whether the creator can still mint or freeze (raw `mintAuthority` /
  `freezeAuthority` values included).
- **How we score** (`/methodology`): every flag's exact threshold as coded,
  why, what it catches, known false positives and data source, plus honest
  limitations.
- **Shareable risk card** (`/api/card/[address]`): a server-rendered PNG.
- **Embeddable widget** (`/embed/[address]`): an iframe-able risk card.
- **Watchlist** (`/watchlist`): pin pools, stored only in your browser.

## Run locally (no API key needed)

Tested on Node.js 22 (`npm test` needs 22.6+ for `--experimental-strip-types`).

```bash
git clone <this repo>
cd <repo folder>
npm install
DEMO_MODE=1 npm run build
DEMO_MODE=1 npm run start
```

Open http://localhost:3000. With `DEMO_MODE=1` the app never calls CoinGecko
or the Solana RPC: it serves a bundled snapshot of real responses recorded
from both (`data/demo-snapshot/`). Every page shows a "Demo data — recorded
CoinGecko snapshot (not live)" badge while this is active.

If `COINGECKO_API_KEY` is missing the app also falls back to the same
snapshot automatically, so a plain `npm run build && npm run start` works too.

Check a running build end to end (use the port your server is on):

```bash
DEMO_MODE=1 npm run start -- -p 3099 &
bash scripts/smoke.sh http://localhost:3099
```

### Live data

```bash
cp .env.example .env     # then set COINGECKO_API_KEY in .env
npm run build && npm run start
```

Get a free Demo key at https://www.coingecko.com/en/api.

### Environment variables

| Name | Purpose |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko API key. Empty means snapshot mode. |
| `COINGECKO_API_PLAN` | `demo` (default) or `pro`; selects base URL and auth header. |
| `SOLANA_RPC_URL` | Optional Solana JSON-RPC URL. Defaults to `https://api.mainnet-beta.solana.com`. |
| `DEMO_MODE` | `1` forces the recorded snapshot. |

### Scripts

- `npm test` — unit tests (risk engine, OHLCV fallback, Solana authority parsing).
- `npm run check:dexes` — one-off live check of CoinGecko network and DEX ids (needs a real key).

## How CoinGecko API is used

All market data comes from CoinGecko's on-chain (GeckoTerminal-powered) API on
the Demo plan, scoped to the Solana network:

- `GET /onchain/networks/solana/new_pools` — the radar list and the source of
  liquidity, 24h volume, FDV, 24h price change, pool creation time and the
  base-token mint id for every pool.
- `GET /onchain/networks/solana/pools/{address}` — the single-pool detail view.
- `GET /onchain/networks/solana/pools/{address}/ohlcv/hour` — candles for the
  sparkline. If this call fails the chart shows an empty state and the risk
  score is unaffected (it does not use OHLCV).
- `GET /onchain/networks/solana/dexes` — used once by `check:dexes` to confirm
  network and DEX ids; not on the request path.

Responses are cached with a short TTL and single-flight de-duplication to stay
inside the Demo plan's rate limit (see `docs/ARCHITECTURE.md`).

## How Solana is used

Solana is used in two ways, both read-only:

1. **On-chain DEX data** (Raydium, Orca, Meteora and others) through CoinGecko,
   as above.
2. **Direct Solana RPC**: for each pool's base token, `lib/solana.ts` calls
   `getAccountInfo` with `jsonParsed` encoding against `SOLANA_RPC_URL` and reads
   `parsed.info.mintAuthority` and `parsed.info.freezeAuthority` (`null` means
   revoked). SPL Token and Token-2022 mints are both supported. The call has a
   5 second timeout, is cached, and on any failure the flag shows
   "couldn't check" instead of blocking the page.

No wallet connection, keys, signing or transactions anywhere in the app.

## The 7 risk flags

Computed by the pure function `computeRisk()` in `lib/risk.ts`. Full thresholds
and limits are on the in-app `/methodology` page and in
[`docs/METHODOLOGY.md`](docs/METHODOLOGY.md).

| Flag | Triggers |
|---|---|
| Thin liquidity | High below $5,000, medium below $20,000 |
| Young pool | High under 1 hour old, medium under 6 hours |
| Volume anomaly | High if 24h volume is over 10x liquidity |
| Extreme volatility | High if 24h move over 50%, medium over 20% |
| FDV overhang | High if FDV is over 100x liquidity |
| Liquidity vs. cohort | Medium if liquidity/FDV is in the bottom quartile of the same batch of pools |
| Creator can still mint / freeze | High if mint or freeze authority is still active (Solana RPC) |

The overall score is High if any high flag fires, Medium if only medium flags
fire, otherwise Low. The thresholds are judgment-based heuristics and have not
been backtested.

## Screenshots

![Radar view](docs/screenshots/radar.png)
![Pool detail + flag breakdown](docs/screenshots/pool-detail.png)
![Shareable risk card](docs/screenshots/risk-card.png)
![Embed widget](docs/screenshots/embed.png)

## Tech

Next.js 15 (App Router, TypeScript) and React 19. No separate backend and no
database: API routes under `app/api/*` proxy CoinGecko, run the risk engine
and render the card; caching is in-memory plus JSON on disk. See
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## AI-use disclosure

This project was built with AI coding tools: Claude Code (lead/orchestrator),
Codex and Antigravity (implementation and review). A human set up the
environment, and handles the demo video, deployment and submission. Tests and
checks cited in this repo were actually run; nothing is fabricated.
