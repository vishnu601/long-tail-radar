"use client";

import { use, useCallback, useEffect, useState } from "react";
import type { Pool, RiskResult } from "@/lib/types";
import styles from "./page.module.css";

type PoolDetailResponse = { pool: Pool; risk: RiskResult; demoMode?: boolean };

/**
 * Best-effort initial guess for demo-mode so the badge shows in the raw
 * server-rendered HTML before the client fetch completes — this route is
 * server-rendered per-request (dynamic, due to the address param), so this
 * reflects the real runtime server env. The fetched `demoMode` field is
 * authoritative once data loads.
 */
const SSR_DEMO_MODE_GUESS = process.env.DEMO_MODE === "1";

function riskBadgeClass(score: RiskResult["score"]): string {
  if (score === "High") return `${styles.riskBadge} ${styles.riskHigh}`;
  if (score === "Medium") return `${styles.riskBadge} ${styles.riskMedium}`;
  return `${styles.riskBadge} ${styles.riskLow}`;
}

export default function EmbedPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = use(params);
  const [data, setData] = useState<PoolDetailResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/pools/${encodeURIComponent(address)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as PoolDetailResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load pool");
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className={styles.card}>
        <p className={styles.state}>Loading…</p>
        {SSR_DEMO_MODE_GUESS && (
          <div className={styles.demoModeNote}>
            Demo data — recorded CoinGecko snapshot (not live).
          </div>
        )}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.card}>
        <p className={styles.state}>Unable to load pool.</p>
        {SSR_DEMO_MODE_GUESS && (
          <div className={styles.demoModeNote}>
            Demo data — recorded CoinGecko snapshot (not live).
          </div>
        )}
      </div>
    );
  }

  const { pool, risk } = data;
  const mintFlag = risk.flags.find((f) => f.id === "mint_freeze_authority");
  const authStatus = mintFlag?.authorityDetail?.status ?? "unknown";
  const topFlags = risk.flags
    .filter((f) => f.id !== "mint_freeze_authority" && f.triggered)
    .slice(0, 2);

  const authorityText =
    authStatus === "active" && mintFlag
      ? mintFlag.message
      : authStatus === "revoked"
        ? "Authorities revoked ✓"
        : "Mint/freeze: couldn't check";

  const authorityClass =
    authStatus === "active"
      ? `${styles.authorityLine} ${styles.authorityActive}`
      : authStatus === "revoked"
        ? `${styles.authorityLine} ${styles.authorityRevoked}`
        : `${styles.authorityLine} ${styles.authorityUnknown}`;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.name} title={pool.name}>
          {pool.name}
        </div>
        <span className={styles.dexBadge}>{pool.dex}</span>
      </div>

      <div className={riskBadgeClass(risk.score)}>{risk.score} risk</div>

      <div className={authorityClass}>{authorityText}</div>

      <ul className={styles.flagList}>
        {topFlags.length === 0 && (
          <li className={styles.flagItem}>
            {authStatus === "active"
              ? "No other risk flags triggered"
              : "No risk flags triggered"}
          </li>
        )}
        {topFlags.map((flag) => (
          <li key={flag.id} className={styles.flagItem}>
            {flag.message}
          </li>
        ))}
      </ul>

      <footer className={styles.footer}>
        Long-Tail Radar · Data by CoinGecko API · Solana RPC · Not financial advice
        {(data.demoMode ?? SSR_DEMO_MODE_GUESS) && (
          <div className={styles.demoModeNote}>
            Demo data — recorded CoinGecko snapshot (not live).
          </div>
        )}
      </footer>
    </div>
  );
}
