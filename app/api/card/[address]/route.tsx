import { ImageResponse } from "next/og";
import { loadNewPoolsCohort, loadPoolDetail } from "@/lib/pools";
import { computeRisk } from "@/lib/risk";
import { getMintAuthority } from "@/lib/solana";
import type { RiskFlag } from "@/lib/types";

export const runtime = "nodejs";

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

function authorityBadgeColors(status: "active" | "revoked" | "unknown"): {
  fg: string;
  bg: string;
  border: string;
} {
  if (status === "active") {
    return { fg: "#fca5a5", bg: "rgba(239, 68, 68, 0.18)", border: "#ef4444" };
  }
  if (status === "revoked") {
    return { fg: "#86efac", bg: "rgba(34, 197, 94, 0.16)", border: "#22c55e" };
  }
  return { fg: "#cbd5e1", bg: "#1e293b", border: "#475569" };
}

function getAuthorityLine(mintFlag?: RiskFlag): {
  status: "active" | "revoked" | "unknown";
  text: string;
} {
  const detailStatus = mintFlag?.authorityDetail?.status;
  if (detailStatus === "active" && mintFlag) {
    return { status: "active", text: mintFlag.message };
  }
  if (detailStatus === "revoked") {
    return { status: "revoked", text: "Solana Mint & Freeze: Authorities revoked" };
  }
  return { status: "unknown", text: "Solana Mint & Freeze: couldn't check" };
}

function renderCard(opts: {
  title: string;
  subtitle: string;
  score: "Low" | "Medium" | "High" | null;
  lines: string[];
  authority?: { status: "active" | "revoked" | "unknown"; text: string };
}) {
  const { title, subtitle, score, lines, authority } = opts;
  const colors = score ? BADGE_COLORS[score] : { fg: "#94a3b8", bg: "#1e293b", border: "#334155" };
  const authColors = authority ? authorityBadgeColors(authority.status) : null;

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
          {authority && authColors && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "12px 20px",
                borderRadius: "10px",
                fontSize: "24px",
                fontWeight: 600,
                color: authColors.fg,
                backgroundColor: authColors.bg,
                border: `1px solid ${authColors.border}`,
                marginTop: "8px",
              }}
            >
              <span>{authority.text}</span>
              {authority.status === "revoked" && (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={authColors.fg}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "14px" }}>
            {lines.map((line, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  fontSize: "27px",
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
          Data via CoinGecko API & Solana RPC · Not financial advice.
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
    const pool = await loadPoolDetail(address, cohort);
    const mintStatus = await getMintAuthority(pool.baseTokenMint ?? null);
    const risk = computeRisk(pool, cohort, mintStatus);
    const mintFlag = risk.flags.find((f) => f.id === "mint_freeze_authority");
    const triggered = risk.flags
      .filter((f) => f.id !== "mint_freeze_authority" && f.triggered)
      .slice(0, 2);
    const lines = triggered.length > 0 ? triggered.map((f) => f.message) : ["No other risk flags triggered."];

    return renderCard({
      title: pool.name,
      subtitle: pool.dex,
      score: risk.score,
      lines,
      authority: getAuthorityLine(mintFlag),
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
