import { fetchCG } from "@/lib/coingecko";
import { getCached } from "@/lib/cache";
import { isDemoMode, readSnapshot } from "@/lib/demoSnapshot";
import { getMintAuthority } from "@/lib/solana";
import type { MintAuthorityStatus, Pool } from "@/lib/types";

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
    base_token?: { data?: { id?: string } };
  };
};

type RawNewPoolsResponse = { data: RawPoolResource[] };
type RawSinglePoolResponse = { data: RawPoolResource };

/**
 * Extracts the Solana base-token mint address from CoinGecko's
 * `relationships.base_token.data.id` (`solana_<mint>`).
 */
export function extractBaseTokenMint(raw: RawPoolResource): string | null {
  const id = raw.relationships?.base_token?.data?.id;
  if (typeof id !== "string") return null;
  if (id.startsWith("solana_")) {
    const mint = id.slice("solana_".length);
    return mint.length > 0 ? mint : null;
  }
  return null;
}

export function mapRawPool(raw: RawPoolResource): Pool {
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
    baseTokenMint: extractBaseTokenMint(raw),
  };
}

/**
 * Loads the current "new Solana pools" cohort from CoinGecko (live) or the
 * demo snapshot, cached for 60s under key "pools:new".
 */
export async function loadNewPoolsCohort(): Promise<Pool[]> {
  return getCached("pools:new", 60_000, async () => {
    const raw = isDemoMode()
      ? await readSnapshot<RawNewPoolsResponse>("new-pools.json")
      : await fetchCG<RawNewPoolsResponse>("/onchain/networks/solana/new_pools", { page: "1" });
    return raw.data.map(mapRawPool);
  });
}

/**
 * Loads a single pool's detail. In DEMO_MODE, falls back to the matching
 * cohort entry when no dedicated pool-<address>.json snapshot exists.
 */
export async function loadPoolDetail(address: string, cohort: Pool[]): Promise<Pool> {
  return getCached(`pool:${address}`, 180_000, async () => {
    if (isDemoMode()) {
      try {
        const raw = await readSnapshot<RawSinglePoolResponse>(`pool-${address}.json`);
        return mapRawPool(raw.data);
      } catch {
        const fromCohort = cohort.find((p) => p.address === address);
        if (fromCohort) return fromCohort;
        throw new Error("Pool not found in demo snapshot");
      }
    }
    const raw = await fetchCG<RawSinglePoolResponse>(`/onchain/networks/solana/pools/${address}`);
    return mapRawPool(raw.data);
  });
}

/**
 * Resolves Solana mint/freeze authority for every pool in parallel without
 * blocking or failing if RPC is slow/unavailable (5s timeout per mint, cached).
 */
export async function loadMintAuthoritiesForPools(
  pools: Pool[]
): Promise<Map<string, MintAuthorityStatus>> {
  const results = await Promise.all(
    pools.map(async (pool) => {
      const status = await getMintAuthority(pool.baseTokenMint ?? null);
      return [pool.address, status] as const;
    })
  );
  return new Map(results);
}
