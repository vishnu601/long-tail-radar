# Methodology — how Long-Tail Radar scores a pool

Mirror of the in-app `/methodology` page. Thresholds are copied from
`lib/risk.ts`; if you change the code, change both.

## Scoring

`computeRisk(pool, cohort, mintAuthority?)` returns 7 flags. The overall score
is **High** if any triggered flag has high severity, **Medium** if none is high
but any is medium, otherwise **Low**. Flags are not weighted or summed.

## Flags

| # | Flag id | Threshold as coded | Data source |
|---|---|---|---|
| 1 | `thin_liquidity` | High: liquidity < $5,000. Medium: < $20,000. | `new_pools` `reserve_in_usd` |
| 2 | `young_pool` | High: age < 1 hour. Medium: < 6 hours. | `new_pools` `pool_created_at` |
| 3 | `volume_anomaly` | High: 24h volume / liquidity > 10. No medium level. | `new_pools` `volume_usd.h24`, `reserve_in_usd` |
| 4 | `extreme_volatility` | High: abs(24h change) > 50%. Medium: > 20%. Missing value: not triggered. | `new_pools` `price_change_percentage.h24` |
| 5 | `fdv_overhang` | High: FDV / liquidity > 100. Missing FDV: not triggered. | `new_pools` `fdv_usd`, `reserve_in_usd` |
| 6 | `liquidity_vs_cohort` | Medium: the pool's liquidity/FDV ratio is at or below the 25th-percentile ratio of the other pools in the same fetched batch. Skipped if FDV is missing or no peer has FDV. | `new_pools` (whole batch) |
| 7 | `mint_freeze_authority` | High: mint authority or freeze authority still set. Both null: positive "Authorities revoked". Check failed: "couldn't check", no effect on score. | Solana RPC `getAccountInfo` (jsonParsed) |

## Why these thresholds, and where they go wrong

Flags 1-6 use round-number cut-offs chosen by judgment. They were **not fitted
to or backtested against historical pools**. The reasoning for each:

1. **Thin liquidity** — at a few thousand dollars, one modest trade moves the
   price a lot and the pool can be drained cheaply. *False positives:*
   legitimate launches that have not attracted liquidity yet.
2. **Young pool** — no track record to judge. *False positives:* every
   legitimate token is young once; the flag means "not enough history".
3. **Volume anomaly** — 10x turnover in a day is far outside organic trading
   for a small pool. *False positives:* genuinely viral tokens; very young
   pools with a short volume window; zero liquidity counts as infinite.
4. **Extreme volatility** — a holder can gain or lose a large share of a
   position in a day. *False positives:* big moves are normal in thin young
   markets, and upward moves are flagged like downward ones.
5. **FDV overhang** — a valuation over 100x the money in the pool is largely
   theoretical. *False positives:* FDV counts locked or unissued supply, so
   it overstates value for many legitimate tokens.
6. **Liquidity vs. cohort** — compares a pool only with pools launched around
   the same time, so the cut-off moves with the market at no extra API cost.
   *False positives:* relative by design, so some pool in every batch is near
   the bottom; the cohort is only about 20 pools so the cut-off is noisy and
   can change between refreshes.
7. **Mint / freeze authority** — mint authority can print unlimited tokens;
   freeze authority can lock holders' tokens. Both are standard on-chain
   rug-pull levers and the check reads the real account state rather than
   estimating. *False positives:* some legitimate tokens (for example
   stablecoins) deliberately keep these authorities. *Limits:* revoked
   authorities do not make a token safe, since liquidity can still be pulled.
   The RPC call has a 5 second timeout and cached results (5 minutes, 30
   seconds when the check failed).

## Limitations

- Heuristics, not backtested; precision and recall are unknown.
- Only the newest page of Solana pools from CoinGecko is scored. No holder
  concentration, liquidity lock, contract code, social or wallet-behaviour
  signals.
- Low means none of the 7 flags fired, not that a token is safe.
- Demo mode serves a recorded snapshot, labelled on every page.
- Data by CoinGecko API. Not financial advice.
