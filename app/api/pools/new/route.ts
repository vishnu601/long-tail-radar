import { isDemoMode } from "@/lib/demoSnapshot";
import { loadMintAuthoritiesForPools, loadNewPoolsCohort } from "@/lib/pools";
import { computeRisk } from "@/lib/risk";
import type { RiskResult } from "@/lib/types";

export async function GET(): Promise<Response> {
  try {
    const pools = await loadNewPoolsCohort();
    const mintStatuses = await loadMintAuthoritiesForPools(pools);
    const risks: Record<string, RiskResult> = {};
    for (const pool of pools) {
      risks[pool.address] = computeRisk(pool, pools, mintStatuses.get(pool.address));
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
