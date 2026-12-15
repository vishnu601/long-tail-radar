# Demo video shot list — Long-Tail Radar

RULES.md allows a demo video up to 3 minutes. This shot list covers
PLAN.md's core 90-second flow verbatim (beats 1–6), plus an optional coda
if you want to use the remaining time.

**Before recording:**
- Run with `DEMO_MODE=1 npm run build && DEMO_MODE=1 npm run start` — this
  guarantees a reproducible recording with no live-API flakiness or rate
  limits.
- Recommended screen resolution: 1920x1080 (or any 16:9), browser window
  maximized, no dev tools open.
- Every page will show a "Demo data — recorded CoinGecko snapshot (not
  live)" badge while `DEMO_MODE=1` is active. **This is expected and
  disclosed, not a bug** — it's a required feature from the D2 judge-panel
  fix (see `.forge/DECISIONS.md` D2), proving the app is honest about its
  data source. Don't cut around it or apologize for it on camera.

## Core 90-second flow

| Time | Click / action | Say (1 short sentence) | Must be visible |
|---|---|---|---|
| 0:00–0:10 | Open the deployed app (`/`). | "Long-Tail Radar scores brand-new Solana pools for risk, using CoinGecko's on-chain data." | Header tagline, the "Not financial advice" footer, the demo-data badge, a table of new Solana pools each with a color-coded risk badge and a 1-line headline reason. |
| 0:10–0:20 | Toggle the sort control between risk score and age. | "You can re-rank by risk or by age — no reload, it's the same fetched data." | The table re-ranking live, same rows, no network spinner/page refresh. |
| 0:20–0:45 | Click a High-risk pool row. | "Here's the flag breakdown — every flag explains itself in plain English with the real numbers behind it." | Pool detail page: name/pair, 24h sparkline (or its "no chart available" empty state), the flag-breakdown card with each triggered flag's message and numbers. |
| 0:45–1:05 | Click "Get shareable risk card." Show the "Copy link" / "Copy embed code" buttons; paste the embed snippet somewhere visible. | "One click turns that into a shareable card or a real embeddable widget — not a screenshot." | The rendered PNG risk card (pool name, risk badge, top 2 flags, CoinGecko credit, disclaimer) and the actual embed `<iframe>` snippet text on screen. |
| 1:05–1:20 | Go back, click a second, Low-risk pool's card. | "Same engine, a different verdict with its own numbers — this is computed, not hardcoded." | The Low-risk card next to (or right after) the High-risk one, visibly different badge/flags/numbers. |
| 1:20–1:30 | Open `/embed/<address>` standalone in a new tab. | "And this is the widget itself, live, ready for someone else's site." | The embed page rendering with no app nav chrome, footer credit and disclaimer still visible. |

This is `scripts/smoke.sh`'s target path — if a beat breaks on camera, it's
a real regression, not a staging artifact.

## Optional coda (if using the full 3 minutes)

| Time | Click / action | Say | Must be visible |
|---|---|---|---|
| +15–30s | Navigate to `/watchlist`, pin a pool from the radar, show it listed. | "You can also pin pools to a simple watchlist — no account needed, it's just local to your browser." | The watchlist page showing the pinned pool; this is pin/unpin only, no delta/history math. |

## Close

End on the radar view or the embed widget with the footer disclaimer and
CoinGecko credit visible, and state the track once more: "Built for
Superteam's Long Tail x CoinGecko hackathon, Analytics, Data & Media
track."
