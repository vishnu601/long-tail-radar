# Draft X posts — Long-Tail Radar

Three drafts. Each uses a real risk card from the recorded DEMO_MODE snapshot
(real CoinGecko + Solana RPC responses captured on 15 Dec 2026). Before
posting, replace `[LIVE_URL]` with the deployed URL and attach the card image
from `[LIVE_URL]/api/card/<address>` (or `docs/screenshots/risk-card.png` for
post 1).

Check the handles before posting: `@coingecko` and `@SuperteamDAO` /
`@superteam` (use whichever the hackathon listing tags). Do not post until
the user says yes.

Honesty rules for these posts: the flags are heuristics, not predictions;
the demo numbers are a snapshot, not live; no "this will rug" or price talk.

---

## Post 1 — the high-risk example

> New Solana pool, Panther / SOL on pump-fun. Long-Tail Radar flags it High risk:
>
> • Liquidity only $452, below the $5,000 threshold
> • Price moved -63.9% in 24h
> • Liquidity/FDV in the bottom quartile of the 20 newest pools
>
> Mint and freeze authority: revoked, read straight from Solana RPC.
>
> Plain-English flags on @coingecko on-chain data, built for the @SuperteamDAO Long Tail hackathon. Not financial advice.
>
> [LIVE_URL]

Card: `/api/card/AnFEKpuNNCxaQGHneQjd9ZeiHfC5BsMnN5Lx55apeNLv`

---

## Post 2 — same engine, different verdict

> Same 7 checks, different answer.
>
> XMAS / SOL (Meteora): Low risk. $23,423 liquidity, FDV 0.5x liquidity, 24h move +11.6%, mint/freeze authority revoked.
>
> AURA / SOL (PumpSwap): Medium. Liquidity $9,688, under the $20,000 caution line.
>
> Every flag shows the number behind it. Data by @coingecko, for @SuperteamDAO Long Tail.
>
> [LIVE_URL]

Cards: `/api/card/D5udUj5idrud7jAkU6yiVoU48XMKmBa7Ds7nhrXgj1AJ` (XMAS) and
`/api/card/Ac9UkQut692kegitLyiaWgFyfdakFissBZ8t1pRxoCDe` (AURA).

---

## Post 3 — the methodology and the embed

> How do you score a 16-hour-old Solana pool without a black box?
>
> Long-Tail Radar runs 7 documented checks on @coingecko on-chain data plus a Solana RPC mint/freeze authority read. Every threshold, its false positives and its limits are on the "How we score" page. Thresholds are judgment calls, not backtested, and the page says so.
>
> Example: SCRVAN / SOL, High (thin liquidity + extreme 24h move). Any card is also an embeddable iframe.
>
> Built for @SuperteamDAO Long Tail. Not financial advice.
>
> [LIVE_URL]

Card: `/api/card/F4aBpr35DoEE4dTZkPLa4ZgR9h1ehjJVYFJKmpw33BMe`. Link the
methodology page as `[LIVE_URL]/methodology` in a reply if you want it.

---

Note: on the live deploy (real key, no DEMO_MODE) the numbers will differ
from these snapshot figures, and these pools may no longer be the newest.
If you post cards from the live site, rewrite the numbers to match the card
you attach.

---

## Short versions (under 280 characters)

The drafts above run 350-520 characters, which needs X Premium. Without it,
use these (each about 230-270 characters with the link):

1. Panther / SOL, new on pump-fun: High risk. Liquidity only $452, price -63.9% in 24h. Mint/freeze authority revoked (read from Solana RPC). Plain-English flags on @coingecko data, for @SuperteamDAO Long Tail. NFA. [LIVE_URL]

2. Same 7 checks, different verdict. XMAS / SOL: Low ($23,423 liquidity, authorities revoked). AURA / SOL: Medium (liquidity under $20k). Every flag shows its number. @coingecko data, @SuperteamDAO Long Tail. NFA. [LIVE_URL]

3. No black box: 7 documented risk checks on @coingecko on-chain data + a Solana mint/freeze authority read. Thresholds, false positives and limits are all public. Any card embeds as an iframe. @SuperteamDAO Long Tail. NFA. [LIVE_URL]
