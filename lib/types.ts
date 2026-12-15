export type Pool = {
  address: string;
  name: string;
  dex: string;
  createdAt: string;
  liquidityUsd: number;
  volume24hUsd: number;
  fdvUsd: number | null;
  priceChange24hPct: number | null;
};

export type RiskFlagId =
  | "thin_liquidity"
  | "young_pool"
  | "volume_anomaly"
  | "extreme_volatility"
  | "fdv_overhang"
  | "liquidity_vs_cohort";

export type RiskFlag = {
  id: RiskFlagId;
  triggered: boolean;
  severity: "low" | "medium" | "high";
  message: string;
};

export type RiskResult = {
  score: "Low" | "Medium" | "High";
  flags: RiskFlag[];
};

export type Candle = [number, number, number, number, number, number];

export type OhlcvResult = { candles: Candle[] } | { unavailable: true };
