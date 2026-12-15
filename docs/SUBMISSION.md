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

**Demo video link**
`[ FILL IN — YouTube/Loom/X link, up to 3 min, recorded per docs/DEMO_SCRIPT.md ]`

**Longer description**

Newly listed, low-cap Solana pools are where the most interesting (and most
dangerous) activity happens — but every existing dashboard (DexScreener,
Birdeye, and the 648+ other submissions in this track) shows the same raw
numbers and leaves the "is this sketchy?" judgment to the viewer. Long-Tail
Radar answers that question directly: it fetches CoinGecko's on-chain
Solana pool data, runs it through a 6-flag explainable risk engine, and
shows a plain-English reason for every flag alongside the real numbers it
was computed from, so nothing is a black box.

The app covers the full loop a trader or a crypto-Twitter writer actually
needs: a sortable radar of new Solana pools ranked by risk, a per-pool flag
breakdown with a 24h OHLCV sparkline, a one-click shareable risk-card image,
and a real embeddable `<iframe>` widget for dropping a pool's risk card into
someone else's site or post — because on a track judged on "would people
share it," the share artifact is the product, not a bolt-on.

What differentiates it from a generic dashboard is the 6th risk flag,
`liquidity_vs_cohort`: instead of another fixed dollar threshold, it
compares a pool's liquidity/FDV ratio against the median of that same ratio
across the other pools fetched in the same batch, and flags pools in the
bottom quartile of their own cohort. It self-calibrates to current market
conditions at zero extra API cost, which is the "original and accurate"
answer this track's own judging lens asks for, rather than a number picked
once at design time.

**How CoinGecko API is used**

All data is CoinGecko's on-chain (GeckoTerminal-powered) Solana API on the
free Demo plan: `new_pools` for the radar list, per-pool detail for the
freshest numbers, and OHLCV for the sparkline. The risk engine
(`lib/risk.ts`) computes all 6 flags live from those fields for every pool;
nothing is canned. See README.md for the full endpoint list.

**How Solana is used**

Every data point — pool identity, DEX (Raydium/Orca/Meteora/etc.),
liquidity, volume, FDV, price change, OHLCV — is on-chain Solana DEX data.
It's deliberately read-only display: no wallet, program, or transaction
integration, by design (a safety choice per this project's own constraints,
not a rules requirement) — see README.md for the full note.

**Team / author**
vishnu601 (GitHub) `[ FILL IN if the submission form wants a full name/
display name beyond the GitHub handle ]`

**AI-assistance disclosure**

This project was built overnight by an AI orchestrator (Claude Code, acting
as lead) that planned the architecture, wrote the core risk engine and
integration code itself, and dispatched well-specified implementation
packets to Codex and Antigravity as labor, reviewing and testing every
piece before merging it. A human set up the environment and will handle
the demo recording, deployment, and submission. No test results, metrics,
or user counts in this repo are fabricated.
