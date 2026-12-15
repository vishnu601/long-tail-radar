# Submission form draft — Long-Tail Radar

Every field below is drafted to the point the human can finish in about
2 minutes. Fields requiring a human action are marked `[ FILL IN ]`.

---

**Project name**
Long-Tail Radar

**One-line pitch**
Long-Tail Radar turns CoinGecko's on-chain Solana pool data into
plain-English risk verdicts for brand-new, low-cap pools — and makes every
verdict a one-click shareable card or embeddable widget.

**Track**
Analytics, Data & Media — Long Tail hackathon by CoinGecko (Superteam
Earn, Global).

**Live app / demo link**
`[ FILL IN — Vercel URL after human deploys ]`

**Public GitHub repo link**
`[ FILL IN — after human pushes the public repo ]`

**X posts with risk cards**
`[ FILL IN — links to the 2-3 X posts drafted in docs/X_POSTS.md ]`

**Embed in the wild (optional)**
`[ FILL IN — URL of a page you control that iframes /embed/<address> ]`

**Demo video link**
`[ FILL IN — YouTube/Loom/X link, up to 3 min, recorded per docs/DEMO_SCRIPT.md ]`

**Longer description**

Newly listed, low-cap Solana pools are where the most interesting (and most
dangerous) activity happens — but the usual dashboards (DexScreener,
Birdeye and similar) show the raw numbers and leaves the "is this sketchy?" judgment to the viewer. Long-Tail
Radar answers that question directly: it fetches CoinGecko's on-chain
Solana pool data, runs it through a 7-flag explainable risk engine, and
shows a plain-English reason for every flag alongside the real numbers it
was computed from, so nothing is a black box.

The app covers the full loop a trader or a crypto-Twitter writer actually
needs: a sortable radar of new Solana pools ranked by risk, a per-pool flag
breakdown with a 24h OHLCV sparkline, a one-click shareable risk-card image,
and a real embeddable `<iframe>` widget for dropping a pool's risk card into
someone else's site or post — because on a track judged on "would people
share it," the share artifact is the product, not a bolt-on.

Two things set it apart from a generic dashboard. First, a Solana-native
rug check: it reads each token's mint and freeze authority directly from
Solana RPC and says plainly whether the creator can still print tokens or
freeze holders. Second, a cohort-relative flag, `liquidity_vs_cohort`, which
compares a pool's liquidity/FDV ratio against the other pools in the same
batch and flags the bottom quartile, so the cut-off moves with the market at
no extra API cost. Every threshold is documented on a "How we score" page
with its rationale, known false positives and limits. The thresholds are
judgment-based heuristics and have not been backtested, and the page says so.

**How CoinGecko API is used**

All market data is CoinGecko's on-chain (GeckoTerminal-powered) Solana API on
the free Demo plan: `new_pools` for the radar list and every risk input
(liquidity, volume, FDV, price change, age, base-token mint), per-pool detail
for the single-pool view, and `ohlcv/hour` for the sparkline. The risk engine
(`lib/risk.ts`) computes all 7 flags live from those fields for every pool;
nothing is canned. See README.md for the full endpoint list.

**How Solana is used**

Pool data is on-chain Solana DEX data (Raydium, Orca, Meteora and others)
via CoinGecko. In addition, `lib/solana.ts` calls Solana JSON-RPC
`getAccountInfo` (jsonParsed) on each pool's base-token mint to read
`mintAuthority` and `freezeAuthority`, for both SPL Token and Token-2022
mints. It is read-only (no wallet, keys, signing or transactions), times out
after 5 seconds and degrades to "couldn't check" without blocking the page.

**Mapping to the judging criteria**

| Criterion | Where it shows |
|---|---|
| Usefulness | Plain-English risk verdict per new pool, with the numbers behind it, shareable as a card or embed, plus a watchlist. |
| CoinGecko data at work | `new_pools`, pool detail and OHLCV drive every flag, the radar, the sparkline and the cards. |
| Execution | Unit tests, a smoke script over the whole demo path, a recorded-snapshot demo mode, graceful degradation on OHLCV and RPC failures, documented methodology. |
| Solana integration | Direct RPC mint/freeze authority check (SPL Token and Token-2022) on top of on-chain DEX data. |
| Design and demo | Colour-coded radar, flag breakdown, risk card, embed widget, and a 90-second scripted demo. |

**Team / author**
vishnu601 (GitHub). (If the form asks for a full name, type it
in the form itself; it is not stored in this repo.)

**AI-assistance disclosure**

This project was built with Claude Code (lead and orchestrator), Codex and
Antigravity (implementation and review). A human set up the environment and
handles the demo recording, deployment and submission. No test results,
metrics or user counts in this repo are fabricated.
