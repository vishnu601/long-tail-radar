import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRisk } from "./risk.ts";
import type { Pool } from "./types.ts";

function basePool(overrides: Partial<Pool> = {}): Pool {
  return {
    address: "pool1",
    name: "TOKEN / SOL",
    dex: "raydium",
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day old
    liquidityUsd: 100_000,
    volume24hUsd: 50_000,
    fdvUsd: 500_000,
    priceChange24hPct: 5,
    ...overrides,
  };
}

function flag(result: ReturnType<typeof computeRisk>, id: string) {
  const f = result.flags.find((f) => f.id === id);
  assert.ok(f, `flag ${id} should exist`);
  return f!;
}

// --- thin_liquidity ---

test("thin_liquidity: triggers high below $5,000", () => {
  const pool = basePool({ liquidityUsd: 2_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "thin_liquidity");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.match(f.message, /\$2,000/);
});

test("thin_liquidity: triggers medium below $20,000", () => {
  const pool = basePool({ liquidityUsd: 10_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "thin_liquidity");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "medium");
});

test("thin_liquidity: not triggered above $20,000", () => {
  const pool = basePool({ liquidityUsd: 100_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "thin_liquidity");
  assert.equal(f.triggered, false);
});

// --- young_pool ---

test("young_pool: triggers high under 1 hour", () => {
  const pool = basePool({ createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString() });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "young_pool");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.match(f.message, /minutes/);
});

test("young_pool: triggers medium under 6 hours", () => {
  const pool = basePool({ createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString() });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "young_pool");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "medium");
});

test("young_pool: not triggered after 6 hours", () => {
  const pool = basePool({ createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "young_pool");
  assert.equal(f.triggered, false);
});

// --- volume_anomaly ---

test("volume_anomaly: triggers high when volume/liquidity > 10x", () => {
  const pool = basePool({ liquidityUsd: 10_000, volume24hUsd: 200_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "volume_anomaly");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.match(f.message, /20\.0x/);
});

test("volume_anomaly: not triggered for normal ratio", () => {
  const pool = basePool({ liquidityUsd: 100_000, volume24hUsd: 50_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "volume_anomaly");
  assert.equal(f.triggered, false);
});

// --- extreme_volatility ---

test("extreme_volatility: triggers high above 50%", () => {
  const pool = basePool({ priceChange24hPct: -62.4 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "extreme_volatility");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.match(f.message, /-62\.4%/);
});

test("extreme_volatility: triggers medium above 20%", () => {
  const pool = basePool({ priceChange24hPct: 25 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "extreme_volatility");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "medium");
});

test("extreme_volatility: not triggered for small moves", () => {
  const pool = basePool({ priceChange24hPct: 2 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "extreme_volatility");
  assert.equal(f.triggered, false);
});

test("extreme_volatility: not triggered when null", () => {
  const pool = basePool({ priceChange24hPct: null });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "extreme_volatility");
  assert.equal(f.triggered, false);
});

// --- fdv_overhang ---

test("fdv_overhang: triggers high when fdv/liquidity > 100x", () => {
  const pool = basePool({ liquidityUsd: 8_000, fdvUsd: 9_000_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "fdv_overhang");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
});

test("fdv_overhang: not triggered for low ratio", () => {
  const pool = basePool({ liquidityUsd: 100_000, fdvUsd: 500_000 });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "fdv_overhang");
  assert.equal(f.triggered, false);
});

test("fdv_overhang: skipped (not triggered) when fdvUsd is null", () => {
  const pool = basePool({ fdvUsd: null });
  const result = computeRisk(pool, [pool]);
  const f = flag(result, "fdv_overhang");
  assert.equal(f.triggered, false);
  assert.match(f.message, /unavailable/);
});

// --- liquidity_vs_cohort ---

test("liquidity_vs_cohort: triggers for pool in the bottom quartile of liquidity/FDV ratio", () => {
  // Build a cohort of 8 "other" pools with varying liquidity/fdv ratios,
  // plus the pool under test which has the worst ratio in the group.
  const target = basePool({ address: "target", liquidityUsd: 1_000, fdvUsd: 10_000_000 }); // ratio 0.0001
  const others: Pool[] = Array.from({ length: 8 }, (_, i) =>
    basePool({
      address: `other-${i}`,
      liquidityUsd: 100_000 * (i + 1),
      fdvUsd: 1_000_000,
    })
  );
  const cohort = [target, ...others];
  const result = computeRisk(target, cohort);
  const f = flag(result, "liquidity_vs_cohort");
  assert.equal(f.triggered, true);
  assert.match(f.message, /worse than/);
  assert.match(f.message, /the 9 newest Solana pools/);
});

test("liquidity_vs_cohort: not triggered for pool with healthy ratio relative to cohort", () => {
  const target = basePool({ address: "target", liquidityUsd: 900_000, fdvUsd: 1_000_000 }); // ratio 0.9
  const others: Pool[] = Array.from({ length: 8 }, (_, i) =>
    basePool({
      address: `other-${i}`,
      liquidityUsd: 10_000 * (i + 1),
      fdvUsd: 1_000_000,
    })
  );
  const cohort = [target, ...others];
  const result = computeRisk(target, cohort);
  const f = flag(result, "liquidity_vs_cohort");
  assert.equal(f.triggered, false);
});

test("liquidity_vs_cohort: not triggered when fdvUsd is null", () => {
  const target = basePool({ address: "target", fdvUsd: null });
  const others: Pool[] = Array.from({ length: 4 }, (_, i) =>
    basePool({ address: `other-${i}`, liquidityUsd: 50_000 * (i + 1), fdvUsd: 1_000_000 })
  );
  const result = computeRisk(target, [target, ...others]);
  const f = flag(result, "liquidity_vs_cohort");
  assert.equal(f.triggered, false);
});

test("liquidity_vs_cohort: not triggered when cohort has no other pools with FDV data", () => {
  const target = basePool({ address: "target", fdvUsd: 500_000 });
  const others: Pool[] = [basePool({ address: "other-1", fdvUsd: null })];
  const result = computeRisk(target, [target, ...others]);
  const f = flag(result, "liquidity_vs_cohort");
  assert.equal(f.triggered, false);
});

// --- score ---

test("score: High when any flag is high severity and triggered", () => {
  const pool = basePool({ liquidityUsd: 1_000 }); // thin_liquidity high
  const result = computeRisk(pool, [pool]);
  assert.equal(result.score, "High");
});

test("score: Medium when highest triggered severity is medium", () => {
  const pool = basePool({ liquidityUsd: 10_000 }); // thin_liquidity medium, nothing else triggers
  const result = computeRisk(pool, [pool]);
  assert.equal(result.score, "Medium");
});

test("score: Low when no flags triggered", () => {
  const pool = basePool();
  const result = computeRisk(pool, [pool]);
  assert.equal(result.score, "Low");
});

// --- mint_freeze_authority ---

test("mint_freeze_authority: active mintAuthority triggers high severity and High score", () => {
  const pool = basePool({ baseTokenMint: "Mint111111111111111111111111111111111111111" });
  const result = computeRisk(pool, [pool], {
    status: "checked",
    mintAddress: "Mint111111111111111111111111111111111111111",
    program: "spl-token",
    mintAuthority: "AuthMint11111111111111111111111111111111111",
    freezeAuthority: null,
  });
  const f = flag(result, "mint_freeze_authority");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.equal(result.score, "High");
  assert.match(f.message, /Creator can still mint/);
  assert.equal(f.authorityDetail?.status, "active");
  assert.equal(
    f.authorityDetail?.mintAuthority,
    "AuthMint11111111111111111111111111111111111"
  );
  assert.equal(f.authorityDetail?.freezeAuthority, null);
  assert.ok(f.whyItMatters && f.whyItMatters.length > 10);
});

test("mint_freeze_authority: active freezeAuthority triggers high severity and High score", () => {
  const pool = basePool({ baseTokenMint: "Mint111111111111111111111111111111111111111" });
  const result = computeRisk(pool, [pool], {
    status: "checked",
    mintAddress: "Mint111111111111111111111111111111111111111",
    program: "spl-token-2022",
    mintAuthority: null,
    freezeAuthority: "AuthFreeze111111111111111111111111111111111",
  });
  const f = flag(result, "mint_freeze_authority");
  assert.equal(f.triggered, true);
  assert.equal(f.severity, "high");
  assert.equal(result.score, "High");
  assert.match(f.message, /Creator can still freeze/);
  assert.equal(f.authorityDetail?.status, "active");
  assert.equal(f.authorityDetail?.mintAuthority, null);
  assert.equal(
    f.authorityDetail?.freezeAuthority,
    "AuthFreeze111111111111111111111111111111111"
  );
});

test("mint_freeze_authority: both revoked is untriggered positive check", () => {
  const pool = basePool({ baseTokenMint: "Mint111111111111111111111111111111111111111" });
  const result = computeRisk(pool, [pool], {
    status: "checked",
    mintAddress: "Mint111111111111111111111111111111111111111",
    program: "spl-token-2022",
    mintAuthority: null,
    freezeAuthority: null,
  });
  const f = flag(result, "mint_freeze_authority");
  assert.equal(f.triggered, false);
  assert.equal(f.severity, "low");
  assert.equal(result.score, "Low");
  assert.match(f.message, /Authorities revoked ✓/);
  assert.equal(f.authorityDetail?.status, "revoked");
  assert.equal(f.authorityDetail?.mintAuthority, null);
  assert.equal(f.authorityDetail?.freezeAuthority, null);
});

test("mint_freeze_authority: unknown is neutral and does not inflate score", () => {
  const pool = basePool();
  const result = computeRisk(pool, [pool], {
    status: "unknown",
    mintAddress: null,
    reason: "RPC timeout",
  });
  const f = flag(result, "mint_freeze_authority");
  assert.equal(f.triggered, false);
  assert.equal(f.severity, "low");
  assert.equal(result.score, "Low");
  assert.match(f.message, /couldn't check/);
  assert.equal(f.authorityDetail?.status, "unknown");
});
