import type {
  MintAuthorityStatus,
  Pool,
  RiskFlag,
  RiskFlagId,
  RiskResult,
} from "./types";

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

function formatAge(ms: number): string {
  const minutes = Math.round(ms / MS_PER_MINUTE);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = ms / MS_PER_HOUR;
  return `${hours.toFixed(1)} hours`;
}

function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function thinLiquidityFlag(pool: Pool): RiskFlag {
  const id: RiskFlagId = "thin_liquidity";
  const liquidity = pool.liquidityUsd;
  if (liquidity < 5_000) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `Liquidity is only ${formatUsd(liquidity)} — below the $5,000 high-risk threshold.`,
    };
  }
  if (liquidity < 20_000) {
    return {
      id,
      triggered: true,
      severity: "medium",
      message: `Liquidity is ${formatUsd(liquidity)} — below the $20,000 caution threshold.`,
    };
  }
  return {
    id,
    triggered: false,
    severity: "low",
    message: `Liquidity is ${formatUsd(liquidity)} — above the $20,000 caution threshold.`,
  };
}

function youngPoolFlag(pool: Pool, now: number): RiskFlag {
  const id: RiskFlagId = "young_pool";
  const createdAtMs = new Date(pool.createdAt).getTime();
  const ageMs = Math.max(0, now - createdAtMs);
  const ageStr = formatAge(ageMs);
  if (ageMs < MS_PER_HOUR) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `This pool is only ${ageStr} old — under the 1 hour high-risk threshold.`,
    };
  }
  if (ageMs < 6 * MS_PER_HOUR) {
    return {
      id,
      triggered: true,
      severity: "medium",
      message: `This pool is ${ageStr} old — under the 6 hour caution threshold.`,
    };
  }
  return {
    id,
    triggered: false,
    severity: "low",
    message: `This pool is ${ageStr} old — above the 6 hour caution threshold.`,
  };
}

function volumeAnomalyFlag(pool: Pool): RiskFlag {
  const id: RiskFlagId = "volume_anomaly";
  const liquidity = pool.liquidityUsd;
  const ratio = liquidity > 0 ? pool.volume24hUsd / liquidity : Infinity;
  const ratioStr = Number.isFinite(ratio) ? `${ratio.toFixed(1)}x` : "infinite";
  if (ratio > 10) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `24h volume is ${ratioStr} its liquidity — far above the 10x anomaly threshold.`,
    };
  }
  return {
    id,
    triggered: false,
    severity: "low",
    message: `24h volume is ${ratioStr} its liquidity — within normal range.`,
  };
}

function extremeVolatilityFlag(pool: Pool): RiskFlag {
  const id: RiskFlagId = "extreme_volatility";
  const pct = pool.priceChange24hPct;
  if (pct == null) {
    return {
      id,
      triggered: false,
      severity: "low",
      message: "24h price change is unavailable.",
    };
  }
  const abs = Math.abs(pct);
  if (abs > 50) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `Price moved ${pct.toFixed(1)}% in 24h — beyond the 50% high-risk threshold.`,
    };
  }
  if (abs > 20) {
    return {
      id,
      triggered: true,
      severity: "medium",
      message: `Price moved ${pct.toFixed(1)}% in 24h — beyond the 20% caution threshold.`,
    };
  }
  return {
    id,
    triggered: false,
    severity: "low",
    message: `Price moved ${pct.toFixed(1)}% in 24h — within normal range.`,
  };
}

function fdvOverhangFlag(pool: Pool): RiskFlag {
  const id: RiskFlagId = "fdv_overhang";
  if (pool.fdvUsd == null) {
    return {
      id,
      triggered: false,
      severity: "low",
      message: "FDV is unavailable.",
    };
  }
  const liquidity = pool.liquidityUsd;
  const ratio = liquidity > 0 ? pool.fdvUsd / liquidity : Infinity;
  const ratioStr = Number.isFinite(ratio) ? `${ratio.toFixed(1)}x` : "infinite";
  if (ratio > 100) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `FDV is ${ratioStr} its liquidity — far above the 100x overhang threshold.`,
    };
  }
  return {
    id,
    triggered: false,
    severity: "low",
    message: `FDV is ${ratioStr} its liquidity — within normal range.`,
  };
}

function liquidityVsCohortFlag(pool: Pool, cohort: Pool[]): RiskFlag {
  const id: RiskFlagId = "liquidity_vs_cohort";
  if (pool.fdvUsd == null || pool.fdvUsd === 0) {
    return {
      id,
      triggered: false,
      severity: "low",
      message: "FDV is unavailable — cohort comparison skipped.",
    };
  }

  const others = cohort.filter((p) => p.address !== pool.address);
  const otherRatios = others
    .filter((p) => p.fdvUsd != null && p.fdvUsd !== 0)
    .map((p) => p.liquidityUsd / (p.fdvUsd as number));

  if (otherRatios.length === 0) {
    return {
      id,
      triggered: false,
      severity: "low",
      message: "Not enough cohort data with FDV to compare.",
    };
  }

  const ownRatio = pool.liquidityUsd / pool.fdvUsd;
  // bottom quartile: how many of the others' ratios this pool's ratio is below
  const worseThanCount = otherRatios.filter((r) => ownRatio < r).length;
  const yPct = Math.round((worseThanCount / otherRatios.length) * 100);
  const xPct = (ownRatio * 100).toFixed(1);
  const n = otherRatios.length + 1; // cohort size including this pool

  // bottom quartile threshold: sort ascending, find the value at 25th percentile
  const sorted = [...otherRatios].sort((a, b) => a - b);
  const q1Index = Math.floor(sorted.length * 0.25);
  const q1Threshold = sorted[Math.min(q1Index, sorted.length - 1)];
  const triggered = ownRatio <= q1Threshold;

  const message = `This pool's liquidity is only ${xPct}% of its FDV — among the ${n} newest Solana pools fetched just now, that's worse than ${yPct}% of them.`;

  return {
    id,
    triggered,
    severity: triggered ? "medium" : "low",
    message,
  };
}

const AUTHORITY_WHY_IT_MATTERS =
  "Mint authority lets the creator print more tokens and dilute holders; freeze authority lets them lock holders' token accounts from trading.";

function shortenPubkey(pubkey: string): string {
  if (pubkey.length <= 12) return pubkey;
  return `${pubkey.slice(0, 6)}...${pubkey.slice(-4)}`;
}

function mintFreezeAuthorityFlag(
  pool: Pool,
  mintStatus?: MintAuthorityStatus
): RiskFlag {
  const id: RiskFlagId = "mint_freeze_authority";
  if (!mintStatus || mintStatus.status === "unknown") {
    return {
      id,
      triggered: false,
      severity: "low",
      message: "Mint & freeze authorities: couldn't check.",
      whyItMatters: AUTHORITY_WHY_IT_MATTERS,
      authorityDetail: {
        status: "unknown",
        mintAddress: mintStatus?.mintAddress ?? pool.baseTokenMint ?? null,
        program: null,
        mintAuthority: null,
        freezeAuthority: null,
      },
    };
  }

  const { mintAuthority, freezeAuthority, program, mintAddress } = mintStatus;
  const hasMint = mintAuthority !== null;
  const hasFreeze = freezeAuthority !== null;

  if (hasMint && hasFreeze) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `Creator can still mint & freeze — mintAuthority (${shortenPubkey(mintAuthority)}) and freezeAuthority (${shortenPubkey(freezeAuthority)}) are active.`,
      whyItMatters: AUTHORITY_WHY_IT_MATTERS,
      authorityDetail: {
        status: "active",
        mintAddress,
        program,
        mintAuthority,
        freezeAuthority,
      },
    };
  }

  if (hasMint) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `Creator can still mint tokens — mintAuthority (${shortenPubkey(mintAuthority)}) is active; freezeAuthority is revoked.`,
      whyItMatters: AUTHORITY_WHY_IT_MATTERS,
      authorityDetail: {
        status: "active",
        mintAddress,
        program,
        mintAuthority,
        freezeAuthority: null,
      },
    };
  }

  if (hasFreeze) {
    return {
      id,
      triggered: true,
      severity: "high",
      message: `Creator can still freeze holders — freezeAuthority (${shortenPubkey(freezeAuthority)}) is active; mintAuthority is revoked.`,
      whyItMatters: AUTHORITY_WHY_IT_MATTERS,
      authorityDetail: {
        status: "active",
        mintAddress,
        program,
        mintAuthority: null,
        freezeAuthority,
      },
    };
  }

  return {
    id,
    triggered: false,
    severity: "low",
    message: "Authorities revoked ✓ — both mintAuthority and freezeAuthority are null.",
    whyItMatters: AUTHORITY_WHY_IT_MATTERS,
    authorityDetail: {
      status: "revoked",
      mintAddress,
      program,
      mintAuthority: null,
      freezeAuthority: null,
    },
  };
}

function scoreFromFlags(flags: RiskFlag[]): "Low" | "Medium" | "High" {
  if (flags.some((f) => f.triggered && f.severity === "high")) return "High";
  if (flags.some((f) => f.triggered && f.severity === "medium")) return "Medium";
  return "Low";
}

/**
 * Computes explainable risk flags for a single pool against a cohort
 * (typically the full list it was fetched alongside), plus optional Solana
 * mint/freeze authority check. Pure function — no I/O.
 */
export function computeRisk(
  pool: Pool,
  cohort: Pool[],
  mintAuthority?: MintAuthorityStatus
): RiskResult {
  const now = Date.now();
  const flags: RiskFlag[] = [
    thinLiquidityFlag(pool),
    youngPoolFlag(pool, now),
    volumeAnomalyFlag(pool),
    extremeVolatilityFlag(pool),
    fdvOverhangFlag(pool),
    liquidityVsCohortFlag(pool, cohort),
    mintFreezeAuthorityFlag(pool, mintAuthority),
  ];

  return {
    score: scoreFromFlags(flags),
    flags,
  };
}
