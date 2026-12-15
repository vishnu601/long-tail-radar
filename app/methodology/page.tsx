import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "How we score — Long-Tail Radar",
  description:
    "Every risk flag in Long-Tail Radar: exact threshold, rationale, false positives, data source, and limits.",
};

type FlagDoc = {
  id: string;
  name: string;
  threshold: string;
  why: string;
  catches: string;
  falsePositives: string;
  source: string;
};

const NEW_POOLS =
  "CoinGecko GET /onchain/networks/solana/new_pools (page 1)";

const FLAGS: FlagDoc[] = [
  {
    id: "thin_liquidity",
    name: "Thin liquidity",
    threshold:
      "High if pool liquidity < $5,000. Medium if < $20,000. Not triggered at $20,000 or more.",
    why: "Round-number cut-offs picked by judgment. At a few thousand dollars of liquidity a single modest trade moves the price a lot and the pool can be drained or abandoned cheaply. They were not fitted to historical data.",
    catches:
      "Pools where exiting a position would cost a large slice of its value, and throwaway pools with a token amount of seed liquidity.",
    falsePositives:
      "Genuinely new but legitimate launches that have not yet attracted liquidity. A small pool is not necessarily a scam; it is just fragile.",
    source: NEW_POOLS + ", field reserve_in_usd.",
  },
  {
    id: "young_pool",
    name: "Young pool",
    threshold:
      "High if pool age < 1 hour. Medium if < 6 hours. Not triggered at 6 hours or more.",
    why: "Very young pools have no track record, and a pool's first hours are when manipulation is hardest to spot. The 1h and 6h marks are round-number judgment calls.",
    catches:
      "Pools too new for any behaviour to be observed, regardless of how their numbers currently look.",
    falsePositives:
      "Every legitimate token is young once. This flag says 'not enough history', not 'bad'. Age is measured from the pool's created-at time in CoinGecko's data, not the token's.",
    source: NEW_POOLS + ", field pool_created_at.",
  },
  {
    id: "volume_anomaly",
    name: "Volume anomaly",
    threshold:
      "High if 24h volume / liquidity > 10. Not triggered otherwise. There is no medium level.",
    why: "Turnover of more than ten times the pool's liquidity in a day is far outside what organic trading in a small pool normally produces, and is consistent with wash trading or a short, frantic pump. The 10x figure is a judgment call.",
    catches:
      "Pools whose volume looks inflated or hype-driven relative to the money actually in them.",
    falsePositives:
      "Genuinely viral tokens, and pools where liquidity was pulled while volume stayed high. Very new pools also have a short volume window, which distorts the ratio. Zero liquidity is treated as an infinite ratio.",
    source: NEW_POOLS + ", fields volume_usd.h24 and reserve_in_usd.",
  },
  {
    id: "extreme_volatility",
    name: "Extreme volatility",
    threshold:
      "High if the absolute 24h price change > 50%. Medium if > 20%. If the change is missing, the flag is not triggered.",
    why: "Moves of this size in a day mean a holder can lose or gain a large share of their position quickly. The 20% and 50% cut-offs are round-number judgment calls.",
    catches:
      "Pools in the middle of a pump, crash, or dump, where the price you see may not last.",
    falsePositives:
      "Large moves are normal for a young token with a thin market, and an upward move is flagged just like a downward one. The flag measures instability, not direction.",
    source: NEW_POOLS + ", field price_change_percentage.h24.",
  },
  {
    id: "fdv_overhang",
    name: "FDV overhang",
    threshold:
      "High if fully diluted value / liquidity > 100. Not triggered otherwise. If FDV is missing, the flag is not triggered.",
    why: "When the headline valuation is more than 100 times the money actually in the pool, the price can be moved by very little capital and the valuation is largely theoretical. The 100x figure is a judgment call.",
    catches:
      "Tokens that look valuable on paper but whose pool could not absorb real selling.",
    falsePositives:
      "FDV counts the whole supply, including tokens that are locked, unissued, or burned but still counted, so it overstates value for many legitimate tokens. Missing FDV silently skips the check.",
    source: NEW_POOLS + ", fields fdv_usd and reserve_in_usd.",
  },
  {
    id: "liquidity_vs_cohort",
    name: "Liquidity vs. cohort",
    threshold:
      "Medium when the pool's liquidity / FDV ratio is at or below the 25th-percentile value of the other pools in the same fetched batch. Skipped if the pool has no FDV, or if no other pool in the batch has one.",
    why: "A fixed dollar cut-off ages badly as market conditions change. Comparing a pool only to the pools launched around the same time makes the threshold move with the market, and it costs no extra API calls. The bottom-quartile cut is a judgment call.",
    catches:
      "Pools whose liquidity is unusually small relative to their own valuation compared with their peers right now.",
    falsePositives:
      "It is relative by design: some pool in every batch is always near the bottom, and the cohort is only the roughly 20 newest pools, so a small or unusual batch gives a noisy cut-off. The cohort is not stored, so the result for one pool can change between refreshes.",
    source:
      NEW_POOLS + ", fields reserve_in_usd and fdv_usd for every pool in the batch.",
  },
  {
    id: "mint_freeze_authority",
    name: "Creator can still mint / freeze",
    threshold:
      "High if the token's mint authority is still set, or its freeze authority is still set, or both. If both are null the flag shows 'Authorities revoked' as a positive. If the check fails for any reason it shows 'couldn't check' and does not affect the score.",
    why: "On Solana, the mint authority can create unlimited new tokens and dilute every holder, and the freeze authority can lock any holder's tokens so they cannot sell. These are the two standard on-chain rug-pull levers, and either one active is a direct, verifiable risk rather than a statistical hint.",
    catches:
      "Tokens whose creator retains the power to print supply or freeze holders, even when the market numbers look healthy.",
    falsePositives:
      "Some legitimate tokens, such as stablecoins and regulated assets, deliberately keep these authorities. Revoked authorities do not mean a token is safe: liquidity can still be pulled and other risks remain.",
    source:
      "Solana JSON-RPC getAccountInfo (jsonParsed) on the base-token mint, reading parsed.info.mintAuthority and parsed.info.freezeAuthority, for both the SPL Token and Token-2022 programs. The mint address comes from CoinGecko's base_token id. 5 second timeout; results are cached for 5 minutes (30 seconds when the check failed).",
  },
];

export default function MethodologyPage() {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.back}>
        ← Back to radar
      </Link>
      <h1 className={styles.title}>How we score</h1>
      <p className={styles.lede}>
        Seven explainable flags, each computed from the data fields named
        below. Nothing is canned and nothing is a black box. These are
        heuristics, not predictions.
      </p>

      <section className={styles.section}>
        <h2>How the overall score is formed</h2>
        <ul>
          <li>
            <strong>High</strong> if any triggered flag has high severity.
          </li>
          <li>
            <strong>Medium</strong> if none is high but any triggered flag is
            medium.
          </li>
          <li>
            <strong>Low</strong> otherwise.
          </li>
        </ul>
        <p>
          Flags are not weighted or summed: one high-severity flag is enough
          for a High score.
        </p>
      </section>

      {FLAGS.map((f) => (
        <article key={f.id} className={styles.flag} id={f.id}>
          <h2>{f.name}</h2>
          <span className={styles.flagId}>
            <code>{f.id}</code>
          </span>
          <dl>
            <dt>Threshold, as coded</dt>
            <dd>{f.threshold}</dd>
            <dt>Why this threshold</dt>
            <dd>{f.why}</dd>
            <dt>What it catches</dt>
            <dd>{f.catches}</dd>
            <dt>Known false positives</dt>
            <dd>{f.falsePositives}</dd>
            <dt>Data source</dt>
            <dd>{f.source}</dd>
          </dl>
        </article>
      ))}

      <section className={styles.section}>
        <h2>Limitations</h2>
        <ul>
          <li>
            The thresholds are heuristics chosen by judgment. They have not
            been backtested against historical pools or validated against
            known rug pulls, so their precision and recall are unknown.
          </li>
          <li>
            The radar only scores the newest page of Solana pools returned by
            CoinGecko at fetch time. It does not look at holder
            concentration, liquidity locks, contract code, social signals, or
            wallet behaviour.
          </li>
          <li>
            A Low score means none of these seven flags fired. It does not
            mean a token is safe.
          </li>
          <li>
            When the app runs in demo mode it serves a recorded snapshot of
            real CoinGecko and Solana RPC responses, and says so on every
            page.
          </li>
          <li>Data by CoinGecko API. Not financial advice.</li>
        </ul>
      </section>
    </main>
  );
}
