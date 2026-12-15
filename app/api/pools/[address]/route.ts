import { fetchCG } from "@/lib/coingecko";
import { getCached } from "@/lib/cache";
import { isDemoMode, readSnapshot } from "@/lib/demoSnapshot";
import { computeRisk } from "@/lib/risk";
import type { Pool } from "@/lib/types";

/**
 * Raw GeckoTerminal "pool" resource shape — duplicated from
 * app/api/pools/new/route.ts because Next.js route modules may only export
 * HTTP method handlers / route config (extra named exports fail the build's
 * route-type check), so this detail route can't import helpers from that
 * route file. Keep these two mapping functions in sync if the upstream
 * response shape changes.
 */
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
type RawSinglePoolResponse = { data: RawPoolResource };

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

/** Same 60s cache key as app/api/pools/new/route.ts — reuses the radar's cohort. */
async function loadNewPoolsCohort(): Promise<Pool[]> {
  return getCached("pools:new", 60_000, async () => {
    const raw = isDemoMode()
      ? await readSnapshot<RawNewPoolsResponse>("new-pools.json")
      : await fetchCG<RawNewPoolsResponse>("/onchain/networks/solana/new_pools", { page: "1" });
    return raw.data.map(mapRawPool);
  });
}

/**
 * Loads a single pool's detail. In DEMO_MODE, only 3 of the 20 pools listed
 * in new-pools.json have a dedicated pool-<address>.json snapshot file. For
 * the rest, fall back to synthesizing the detail from the matching entry in
 * the new-pools cohort (which is already loaded for the risk calc) instead
 * of throwing ENOENT — every pool in the radar must be clickable.
 */
async function loadPool(address: string, cohort: Pool[]): Promise<Pool> {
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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ address: string }> }
): Promise<Response> {
  try {
    const { address } = await params;
    const cohort = await loadNewPoolsCohort();
    const pool = await loadPool(address, cohort);
    const risk = computeRisk(pool, cohort);
    return Response.json({ pool, risk, demoMode: isDemoMode() });
  } catch (err) {
    console.error(
      `pools/[address]: failed to load pool detail: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return Response.json({ error: "Pool detail unavailable" }, { status: 502 });
  }
}
