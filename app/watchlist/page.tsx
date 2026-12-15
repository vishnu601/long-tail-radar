"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Pool, RiskResult } from "@/lib/types";
import styles from "./page.module.css";

const WATCHLIST_KEY = "longtail-watchlist";

type PoolDetailResponse = {
  pool: Pool;
  risk: RiskResult;
};

type WatchlistEntryState =
  | { status: "loading" }
  | { status: "ready"; pool: Pool; risk: RiskResult }
  | { status: "error"; message: string };

function readWatchlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item === "string" && item.trim().length > 0 && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
    return result;
  } catch {
    return [];
  }
}

function writeWatchlist(addresses: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(addresses));
  } catch {
    // Ignore storage write errors (e.g., private browsing quota)
  }
}

function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function riskBadgeClass(score: RiskResult["score"]): string {
  if (score === "High") return `${styles.riskBadge} ${styles.riskHigh}`;
  if (score === "Medium") return `${styles.riskBadge} ${styles.riskMedium}`;
  return `${styles.riskBadge} ${styles.riskLow}`;
}

export default function WatchlistPage() {
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [addresses, setAddresses] = useState<string[]>([]);
  const [entries, setEntries] = useState<Record<string, WatchlistEntryState>>({});

  useEffect(() => {
    const initial = readWatchlist();
    setAddresses(initial);
    setHydrated(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === WATCHLIST_KEY) {
        setAddresses(readWatchlist());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated || addresses.length === 0) return;

    const controller = new AbortController();

    for (const address of addresses) {
      setEntries((prev) => {
        if (prev[address]?.status === "ready") return prev;
        return { ...prev, [address]: { status: "loading" } };
      });

      fetch(`/api/pools/${encodeURIComponent(address)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          return (await res.json()) as PoolDetailResponse;
        })
        .then((data) => {
          if (controller.signal.aborted) return;
          setEntries((prev) => ({
            ...prev,
            [address]: { status: "ready", pool: data.pool, risk: data.risk },
          }));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setEntries((prev) => ({
            ...prev,
            [address]: {
              status: "error",
              message:
                err instanceof Error ? err.message : "Failed to load pool",
            },
          }));
        });
    }

    return () => controller.abort();
  }, [hydrated, addresses]);

  function handleUnpin(address: string) {
    const next = addresses.filter((a) => a !== address);
    writeWatchlist(next);
    setAddresses(next);
    setEntries((prev) => {
      const copy = { ...prev };
      delete copy[address];
      return copy;
    });
  }

  return (
    <main className={styles.page}>
      <nav className={styles.topBar} aria-label="Watchlist navigation">
        <Link href="/" className={styles.backLink}>
          ← Back to Radar
        </Link>
        {hydrated && (
          <span className={styles.countPill}>
            {addresses.length} {addresses.length === 1 ? "pool" : "pools"} pinned
          </span>
        )}
      </nav>

      <header className={styles.header}>
        <h1 className={styles.title}>
          Watchlist{" "}
          <span className={styles.titleSubtitle}>
            — pinned Solana pools stored locally in your browser.
          </span>
        </h1>
      </header>

      {!hydrated && (
        <div className={styles.stateBox} role="status">
          <p className={styles.stateTitle}>Loading watchlist…</p>
        </div>
      )}

      {hydrated && addresses.length === 0 && (
        <div className={styles.stateBox}>
          <p className={styles.stateTitle}>Your watchlist is empty</p>
          <p className={styles.stateDetail}>
            No pools pinned yet. Add one from the radar or a pool&apos;s detail
            page.
          </p>
          <Link href="/" className={styles.primaryLink}>
            Browse Radar
          </Link>
        </div>
      )}

      {hydrated && addresses.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Pool</th>
                <th>DEX</th>
                <th>Risk</th>
                <th className={styles.actionCol}>Action</th>
              </tr>
            </thead>
            <tbody>
              {addresses.map((address) => {
                const entry = entries[address];
                const href = `/pool/${encodeURIComponent(address)}`;

                return (
                  <tr key={address} className={styles.row}>
                    <td className={styles.poolCell}>
                      {entry?.status === "ready" ? (
                        <>
                          <Link href={href} className={styles.poolLink}>
                            {entry.pool.name}
                          </Link>
                          <div className={styles.poolAddress}>
                            {shortenAddress(entry.pool.address)}
                          </div>
                        </>
                      ) : (
                        <>
                          <Link href={href} className={styles.poolLink}>
                            {shortenAddress(address)}
                          </Link>
                          <div className={styles.poolAddress}>{address}</div>
                        </>
                      )}
                    </td>

                    <td>
                      {entry?.status === "ready" ? (
                        <span className={styles.dexBadge}>{entry.pool.dex}</span>
                      ) : (
                        <span className={styles.mutedText}>—</span>
                      )}
                    </td>

                    <td>
                      {entry?.status === "ready" ? (
                        <span className={riskBadgeClass(entry.risk.score)}>
                          {entry.risk.score}
                        </span>
                      ) : entry?.status === "error" ? (
                        <span className={styles.errorText}>
                          Unavailable ({entry.message})
                        </span>
                      ) : (
                        <span className={styles.mutedText}>Loading…</span>
                      )}
                    </td>

                    <td className={styles.actionCol}>
                      <button
                        type="button"
                        className={styles.unpinButton}
                        onClick={() => handleUnpin(address)}
                      >
                        Unpin
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <footer className={`disclaimer ${styles.footer}`}>
        Data via CoinGecko API. Not financial advice.
      </footer>
    </main>
  );
}
