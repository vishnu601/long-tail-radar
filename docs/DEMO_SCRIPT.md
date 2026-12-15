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
| 0:00-0:10 | Open `/` with a High-risk pool already visible at the top (sort by risk). Within the first 5 seconds, click it so the flag lands on screen. | "This pool just launched and Long-Tail Radar already flags it: creator can still mint, thin liquidity." | A risky pool being flagged within 5 seconds; header, demo-data badge, risk badges. |
| 0:10-0:18 | Toggle the sort between risk and age. | "Re-rank by risk or age, no reload." | Table re-ranking live. |
| 0:18-0:40 | Click a High-risk pool. Scroll to the "Creator can still mint / freeze" flag. | "This is the Solana-native rug check: it reads the token's mint and freeze authority straight from the chain. Active means the creator can still print tokens or freeze holders." | Pool detail, the authority flag with raw `mintAuthority` / `freezeAuthority` values and the "Solana RPC" tag; other flags with their numbers. |
| 0:40-0:55 | Click "How this threshold was chosen" on a flag, landing on `/methodology`. Scroll briefly. | "Every threshold is documented: why it was chosen, what it catches, its false positives, and the honest limits." | `/methodology` showing a flag's threshold, false positives and data source. |
| 0:55-1:10 | Back on the pool, click "Get shareable risk card". | "One click gives a shareable card or an embeddable widget." | The PNG card with its top flags, CoinGecko credit and disclaimer. |
| 1:10-1:22 | Open a Low-risk pool's card (ideally one showing "Authorities revoked"). | "Same engine, different verdict, computed per pool." | Visibly different badge, flags and numbers. |
| 1:22-1:30 | Open `/embed/<address>` in a new tab. | "And this is the widget itself, ready for someone else's site." | Embed page with footer credit and disclaimer. |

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
