import { isDemoMode } from "@/lib/demoSnapshot";
import { loadNewPoolsCohort, loadPoolDetail } from "@/lib/pools";
import { computeRisk } from "@/lib/risk";
import { getMintAuthority } from "@/lib/solana";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ address: string }> }
): Promise<Response> {
  try {
    const { address } = await params;
    const cohort = await loadNewPoolsCohort();
    const pool = await loadPoolDetail(address, cohort);
    const mintStatus = await getMintAuthority(pool.baseTokenMint ?? null);
    const risk = computeRisk(pool, cohort, mintStatus);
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
