# Video checklist — 90 seconds (from docs/DEMO_SCRIPT.md)

## Before you hit record
- [ ] `DEMO_MODE=1 npm run build && DEMO_MODE=1 npm run start` (or record the live Vercel URL if it works well).
- [ ] Browser maximized at 1920x1080, dev tools closed, bookmarks bar hidden.
- [ ] Tabs pre-opened: `/`, `/pool/AnFEKpuNNCxaQGHneQjd9ZeiHfC5BsMnN5Lx55apeNLv` (Panther, High), `/api/card/D5udUj5idrud7jAkU6yiVoU48XMKmBa7Ds7nhrXgj1AJ` (XMAS, Low), `/embed/AnFEKpuNNCxaQGHneQjd9ZeiHfC5BsMnN5Lx55apeNLv`.
- [ ] The "Demo data" badge is expected. Don't hide it.

## Correction to DEMO_SCRIPT.md (important)
In the recorded snapshot **all 20 pools have mint and freeze authority
revoked**. No demo pool shows "creator can still mint". So do NOT say the
0:00 line from DEMO_SCRIPT.md ("creator can still mint, thin liquidity").
Use the corrected lines below. If you record against the live site and find
a pool with active authority, you can use the original line for that pool.

## Shot list

| Time | Do | Say | Check on screen |
|---|---|---|---|
| 0:00-0:10 | Open `/` sorted by risk, click Panther / SOL within 5 s. | "This pool just launched and Long-Tail Radar already flags it: thin liquidity and a 64% drop in a day." | High badge, demo badge, "Data by CoinGecko API". |
| 0:10-0:18 | Back to radar, toggle sort Risk / Age. | "Re-rank by risk or age, no reload." | Table re-orders. |
| 0:18-0:40 | On Panther, scroll to "Creator can still mint / freeze". | "This is the Solana-native rug check: it reads the token's mint and freeze authority straight from the chain. Here both are revoked, so the creator can't print or freeze." | Raw `mintAuthority: null`, `freezeAuthority: null`, "Solana RPC" tag. |
| 0:40-0:55 | Click "How this threshold was chosen", land on `/methodology`, scroll. | "Every threshold is documented: why, what it catches, false positives, and limits." | A flag's threshold and false positives. |
| 0:55-1:10 | Back on Panther, click "Get shareable risk card". | "One click gives a shareable card or an embeddable widget." | PNG card with flags, CoinGecko credit, disclaimer. |
| 1:10-1:22 | Open XMAS card tab. | "Same engine, different verdict, computed per pool." | Low badge, different numbers. |
| 1:22-1:30 | Open the embed tab. | "And this is the widget itself, ready for someone else's site. Built for Superteam's Long Tail by CoinGecko." | Embed with footer credit and disclaimer. |

Optional coda (up to 3:00 total): `/watchlist`, pin a pool, show it listed.
Say it's stored only in the browser.

## After recording
- [ ] Length under 3:00 (target ~1:30).
- [ ] Upload to YouTube (unlisted is fine), Loom or X. Copy the link into `docs/SUBMISSION.md`.
