# Long-Tail Radar

**Long-Tail Radar turns CoinGecko's on-chain Solana pool data into
plain-English risk verdicts for brand-new, low-cap pools — and makes every
verdict a one-click shareable card or embeddable widget.**

**Target user**: a Solana-native trader/degen scrolling Birdeye/DexScreener
for new pools who wants a 5-second "is this one obviously sketchy?" read
before clicking through, and a crypto-Twitter/newsletter writer who wants a
clean, embeddable risk chart to drop into a post without screenshotting a
dashboard.

Built for the Superteam x CoinGecko "Long Tail" hackathon, **Analytics,
Data & Media** track.

---

## Setup

```bash
git clone <this repo>
cd long-tail-radar   # or whatever you named the checkout
npm install
cp .env.example .env
```

Then either:

- **With a free CoinGecko Demo API key** (recommended for the most "live"
  experience): sign up at https://www.coingecko.com/en/api, put the key in
  `.env` as `COINGECKO_API_KEY=` and leave `COINGECKO_API_PLAN=demo`.
- **With no key at all**: set `DEMO_MODE=1` in `.env`. The app reads a
  bundled recorded snapshot of real CoinGecko responses from
  `data/demo-snapshot/` instead of calling the live API. This is the path
  used to record the demo video, so it is guaranteed reproducible.

You do not strictly need to set `DEMO_MODE=1` yourself: if `COINGECKO_API_KEY`
is absent at runtime, the app auto-falls-back to the same recorded snapshot
(verified behavior — see `.forge/STATE.md` Phase P4). Every page shows a
"Demo data — recorded CoinGecko snapshot (not live)" badge whenever snapshot
data is being served, so it's always clear which mode you're looking at.

## Run

```bash
npm run build
npm run start
```

or for local development with hot reload:

```bash
npm run dev
```

No-key / guaranteed-reproducible path (same one used for the demo video):

```bash
DEMO_MODE=1 npm run build
DEMO_MODE=1 npm run start
```

Other available scripts:
- `npm run test` — unit tests for the risk engine and OHLCV fallback
  (`lib/*.test.ts`).
- `npm run check:dexes` — a one-off live sanity check against
  `/onchain/networks/solana/dexes` to confirm network/DEX ids (requires a
  real API key; not needed to run the app itself).
- `npm run lint` — ESLint.

## How CoinGecko API is used

All data comes from CoinGecko's GeckoTerminal-powered on-chain (DeFi) API,
scoped to the Solana network, on the free Demo plan:

- `GET /onchain/networks/solana/new_pools` — the radar's core data source:
  newest Solana pools (name, DEX, created-at, liquidity, 24h volume, FDV,
  24h price change).
- `GET /onchain/networks/solana/pools/{address}` — freshest numbers for a
  single pool on the detail view.
- `GET /onchain/networks/solana/pools/{address}/ohlcv/{timeframe}` — 24h
  OHLCV candles for the sparkline. The exact accepted `timeframe` value on
  the Demo plan was unverified going into the build; the app is designed so
  the sparkline degrades to a "no chart available" empty state rather than
  breaking the page if this call fails (OHLCV is not load-bearing for the
  risk score, which only uses liquidity/volume/FDV/age/price-change fields).
- `GET /onchain/networks/solana/dexes` — fetched once to confirm DEX ids
  (`raydium`, `orca`, `meteora`, etc.); not on the hot path.

None of the risk verdicts are canned. `lib/risk.ts` is a pure function
(`computeRisk(pool, cohort)`) that computes 6 explainable flags directly from
the fields above for every pool, every time:

1. **Thin liquidity** — liquidity below a fixed dollar threshold.
2. **Young pool** — pool age below a fixed threshold.
3. **Volume anomaly** — 24h volume far above liquidity.
4. **Extreme volatility** — large 24h price swing.
5. **FDV overhang** — fully-diluted value far above liquidity.
6. **`liquidity_vs_cohort`** (the differentiator) — compares the pool's
   liquidity/FDV ratio against the **median of that same ratio across the
   other pools fetched in the same `new_pools` page**, and triggers when
   it's in the bottom quartile of its own cohort — a self-calibrating
   threshold instead of a number picked at design time, computed at zero
   extra API cost since the cohort data is already fetched.

Each flag's message includes the raw numbers it was computed from, so you
can verify it against the live data yourself.

## How Solana is used

Every data point in the app — pool identity, DEX, liquidity, volume, FDV,
price change, OHLCV — is **on-chain Solana DEX data** (Raydium, Orca,
Meteora, and others, confirmed live via `/onchain/networks/solana/dexes`)
surfaced through CoinGecko's GeckoTerminal-powered API. Solana on-chain data
is the entire substrate the product is built on, not an afterthought.

This is deliberately **read-only display**: there is no wallet connection,
no program interaction, and no transaction signing anywhere in the app. That
is a safety choice, not a limitation of the build — this project shows
market/liquidity data for research and awareness only, never facilitates a
buy/sell action, and carries a "Not financial advice" disclaimer on every
page.

## Screenshots

*(placeholders — to be filled in by the human before submission, see
`docs/screenshots/.gitkeep` for the list)*

![Radar view](docs/screenshots/radar.png)
![Pool detail + flag breakdown](docs/screenshots/pool-detail.png)
![Shareable risk card](docs/screenshots/risk-card.png)
![Embed widget](docs/screenshots/embed.png)

## Tech

Next.js 15 (App Router, TypeScript), React 19. No separate backend — API
routes under `app/api/*` are the CoinGecko proxy, the risk engine, and the
`ImageResponse`-based risk-card renderer. No database — an in-memory +
on-disk JSON TTL cache only. See `docs/ARCHITECTURE.md` for the full
diagram and caching strategy.

## Not financial advice

Nothing in this app is investment advice. Risk flags are explainable
heuristics, not predictions.

## AI-assistance disclosure

This project was built overnight by an AI orchestrator (Claude Code, acting
as lead) that planned the architecture, wrote the core risk engine and
integration code itself, and dispatched well-specified implementation
packets to Codex and Antigravity as labor, reviewing and testing every
piece before merging it. A human set up the environment, will record the
demo video, and will handle deployment and submission. No test results,
metrics, or user counts in this repo are fabricated; anything not directly
verified is flagged as such in `.forge/RULES.md` and `.forge/HUMAN_TODO.md`.
