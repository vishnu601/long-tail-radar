"use client";

import { use, useCallback, useEffect, useState } from "react";
import type { Pool, RiskResult } from "@/lib/types";
import styles from "./page.module.css";

type PoolDetailResponse = { pool: Pool; risk: RiskResult };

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
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.card}>
        <p className={styles.state}>Unable to load pool.</p>
      </div>
    );
  }

  const { pool, risk } = data;
  const topFlags = risk.flags.filter((f) => f.triggered).slice(0, 2);

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.name} title={pool.name}>
          {pool.name}
        </div>
        <span className={styles.dexBadge}>{pool.dex}</span>
      </div>

      <div className={riskBadgeClass(risk.score)}>{risk.score} risk</div>

      <ul className={styles.flagList}>
        {topFlags.length === 0 && (
          <li className={styles.flagItem}>No risk flags triggered</li>
        )}
        {topFlags.map((flag) => (
          <li key={flag.id} className={styles.flagItem}>
            {flag.message}
          </li>
        ))}
      </ul>

      <footer className={styles.footer}>
        Long-Tail Radar · Data via CoinGecko · Not financial advice
      </footer>
    </div>
  );
}
