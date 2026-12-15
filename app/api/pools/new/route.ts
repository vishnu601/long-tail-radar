import { fetchCG } from "@/lib/coingecko";
import { getCached } from "@/lib/cache";
import { isDemoMode, readSnapshot } from "@/lib/demoSnapshot";
import { computeRisk } from "@/lib/risk";
import type { Pool, RiskResult } from "@/lib/types";

/** Raw GeckoTerminal "pool" resource shape (shared by list + detail endpoints). */
type RawPoolAttributes = {
  address: string;
  name: string;
  pool_created_at: string;
  reserve_in_usd: string;
  fdv_usd: string | null;
  market_cap_usd: string | null;
  volume_usd: { h24: string };
  price_change_percentage: { h24: string | null };
};

type RawPoolResource = {
  id: string;
  type: string;
  attributes: RawPoolAttributes;
  relationships: {
    dex: { data: { id: string } };
    base_token?: { data: { id: string } };
  };
};

type RawNewPoolsResponse = { data: RawPoolResource[] };

/** Maps a single raw GeckoTerminal pool resource into our internal Pool type. */
function mapRawPool(raw: RawPoolResource): Pool {
  const a = raw.attributes;
  return {
    address: a.address,
    name: a.name,
    dex: raw.relationships.dex.data.id,
    createdAt: a.pool_created_at,
    liquidityUsd: Number(a.reserve_in_usd),
    volume24hUsd: Number(a.volume_usd.h24),
    fdvUsd: a.fdv_usd == null ? null : Number(a.fdv_usd),
    priceChange24hPct:
      a.price_change_percentage.h24 == null ? null : Number(a.price_change_percentage.h24),
  };
}

/**
 * Loads the current "new Solana pools" cohort, from CoinGecko (live) or the
 * demo snapshot. Cached for 60s under key "pools:new" — the single-pool
 * detail route uses the *same* cache key to build its cohort, so loading a
 * pool detail after the radar costs no extra CoinGecko calls.
 */
async function loadNewPools(): Promise<Pool[]> {
  return getCached("pools:new", 60_000, async () => {
    const raw = isDemoMode()
      ? await readSnapshot<RawNewPoolsResponse>("new-pools.json")
      : await fetchCG<RawNewPoolsResponse>("/onchain/networks/solana/new_pools", { page: "1" });
    return raw.data.map(mapRawPool);
  });
}

export async function GET(): Promise<Response> {
  try {
    const pools = await loadNewPools();
    const risks: Record<string, RiskResult> = {};
    for (const pool of pools) {
      risks[pool.address] = computeRisk(pool, pools);
    }
    return Response.json({ pools, risks, demoMode: isDemoMode() });
  } catch (err) {
    console.error(
      `pools/new: failed to load pools: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return Response.json({ error: "Pool feed unavailable" }, { status: 502 });
  }
}
