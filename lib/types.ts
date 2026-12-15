export type Pool = {
  address: string;
  name: string;
  dex: string;
  createdAt: string;
  liquidityUsd: number;
  volume24hUsd: number;
  fdvUsd: number | null;
  priceChange24hPct: number | null;
  baseTokenMint?: string | null;
};

export type MintAuthorityStatus =
  | {
      status: "checked";
      mintAddress: string;
      program: "spl-token" | "spl-token-2022";
      mintAuthority: string | null;
      freezeAuthority: string | null;
    }
  | {
      status: "unknown";
      mintAddress: string | null;
      reason?: string;
    };

export type RiskFlagId =
  | "thin_liquidity"
  | "young_pool"
  | "volume_anomaly"
  | "extreme_volatility"
  | "fdv_overhang"
  | "liquidity_vs_cohort"
  | "mint_freeze_authority";

export type MintAuthorityDetail = {
  status: "revoked" | "active" | "unknown";
  mintAddress: string | null;
  program: "spl-token" | "spl-token-2022" | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
};

export type RiskFlag = {
  id: RiskFlagId;
  triggered: boolean;
  severity: "low" | "medium" | "high";
  message: string;
  whyItMatters?: string;
  authorityDetail?: MintAuthorityDetail;
};

export type RiskResult = {
  score: "Low" | "Medium" | "High";
  flags: RiskFlag[];
};

export type Candle = [number, number, number, number, number, number];

export type OhlcvResult = { candles: Candle[] } | { unavailable: true };
