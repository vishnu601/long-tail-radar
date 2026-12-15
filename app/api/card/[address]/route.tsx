import { ImageResponse } from "next/og";
import { fetchCG } from "@/lib/coingecko";
import { getCached } from "@/lib/cache";
import { isDemoMode, readSnapshot } from "@/lib/demoSnapshot";
import { computeRisk } from "@/lib/risk";
import type { Pool } from "@/lib/types";

export const runtime = "nodejs";

/**
 * Raw GeckoTerminal "pool" resource shape — duplicated from
 * app/api/pools/[address]/route.ts / app/api/pools/new/route.ts because
 * Next.js route modules may only export HTTP method handlers / route config,
 * so this route can't import helpers from its siblings. Keep these mapping
 * functions in sync if the upstream response shape changes.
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
 * Same demo-snapshot fallback as app/api/pools/[address]/route.ts: only 3 of
 * the 20 demo pools have a dedicated pool-<address>.json file, so fall back
 * to the matching cohort entry instead of throwing ENOENT.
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

// Same color convention as app/page.module.css's .riskLow/.riskMedium/.riskHigh.
const BADGE_COLORS: Record<"Low" | "Medium" | "High", { fg: string; bg: string; border: string }> = {
  Low: { fg: "#15803d", bg: "#dcfce7", border: "#86efac" },
  Medium: { fg: "#b45309", bg: "#fef3c7", border: "#fcd34d" },
  High: { fg: "#b91c1c", bg: "#fee2e2", border: "#fca5a5" },
};

function cardStyle() {
  return {
    width: "1200px",
    height: "630px",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "space-between" as const,
    backgroundColor: "#0b1120",
    color: "#f8fafc",
    padding: "56px",
    fontFamily: "sans-serif",
  };
}

function renderCard(opts: {
  title: string;
  subtitle: string;
  score: "Low" | "Medium" | "High" | null;
  lines: string[];
}) {
  const { title, subtitle, score, lines } = opts;
  const colors = score ? BADGE_COLORS[score] : { fg: "#94a3b8", bg: "#1e293b", border: "#334155" };

  return new ImageResponse(
    (
      <div style={cardStyle()}>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: "48px", fontWeight: 700, lineHeight: 1.2, display: "flex" }}>
                {title}
              </div>
              <div style={{ fontSize: "26px", color: "#94a3b8", display: "flex" }}>{subtitle}</div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 28px",
                borderRadius: "999px",
                fontSize: "30px",
                fontWeight: 700,
                color: colors.fg,
                backgroundColor: colors.bg,
                border: `2px solid ${colors.border}`,
              }}
            >
              {score ? `${score} Risk` : "Unavailable"}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "28px" }}>
            {lines.map((line, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  fontSize: "28px",
                  lineHeight: 1.4,
                  color: "#e2e8f0",
                }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: "22px", color: "#64748b" }}>
          Data via CoinGecko API · Not financial advice.
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ address: string }> }
): Promise<Response> {
  const { address } = await params;
  try {
    const cohort = await loadNewPoolsCohort();
    const pool = await loadPool(address, cohort);
    const risk = computeRisk(pool, cohort);
    const triggered = risk.flags.filter((f) => f.triggered).slice(0, 2);
    const lines = triggered.length > 0 ? triggered.map((f) => f.message) : ["No flags triggered."];

    return renderCard({
      title: pool.name,
      subtitle: pool.dex,
      score: risk.score,
      lines,
    });
  } catch (err) {
    console.error(
      `card/[address]: failed to render risk card: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return renderCard({
      title: "Pool data unavailable",
      subtitle: address,
      score: null,
      lines: ["Could not load risk data for this pool right now."],
    });
  }
}
