import type { Candle, OhlcvResult } from "./types";

/**
 * Validates and extracts the candle list from a raw CoinGecko on-chain OHLCV
 * response:
 *   { data: { attributes: { ohlcv_list: Candle[] } } }
 *
 * Pure function, no network/cache/try-catch concerns — throws a descriptive
 * error on any shape mismatch so callers can decide how to degrade.
 */
export function parseOhlcvResponse(raw: unknown): Candle[] {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("parseOhlcvResponse: raw response is not an object");
  }

  const data = (raw as Record<string, unknown>).data;
  if (typeof data !== "object" || data === null) {
    throw new Error("parseOhlcvResponse: missing data field");
  }

  const attributes = (data as Record<string, unknown>).attributes;
  if (typeof attributes !== "object" || attributes === null) {
    throw new Error("parseOhlcvResponse: missing data.attributes field");
  }

  const ohlcvList = (attributes as Record<string, unknown>).ohlcv_list;
  if (!Array.isArray(ohlcvList)) {
    throw new Error(
      "parseOhlcvResponse: missing or non-array data.attributes.ohlcv_list"
    );
  }

  return ohlcvList.map((entry, index) => {
    if (
      !Array.isArray(entry) ||
      entry.length !== 6 ||
      !entry.every((v) => typeof v === "number")
    ) {
      throw new Error(
        `parseOhlcvResponse: ohlcv_list[${index}] is not a 6-tuple of numbers`
      );
    }
    return entry as Candle;
  });
}

const UNAVAILABLE: OhlcvResult = { unavailable: true };

/**
 * `loadOhlcv`'s fetch/cache/demo-mode dependencies, injected by the caller
 * (the route handler). Keeping this file free of value-imports from sibling
 * lib modules means it has no cross-module runtime import to resolve, so
 * it loads identically under plain `node --test` and under Next's bundler
 * — both of which disagree on whether relative imports may carry a literal
 * `.ts` extension.
 */
export type LoadOhlcvDeps = {
  fetchCG: <T>(path: string, params?: Record<string, string>) => Promise<T>;
  isDemoMode: () => boolean;
  readSnapshot: <T>(fileName: string) => Promise<T>;
};

/**
 * Orchestrates the demo-snapshot / live-fetch branches and maps the result
 * to `OhlcvResult`. Never throws — on any failure (missing snapshot, network
 * error, malformed shape) it degrades to `{ unavailable: true }` so the
 * caller (the route handler) can always respond with HTTP 200.
 */
export async function loadOhlcv(
  address: string,
  deps: LoadOhlcvDeps
): Promise<OhlcvResult> {
  if (deps.isDemoMode()) {
    try {
      // Snapshot files store the raw CoinGecko envelope verbatim (same
      // shape as the live API), not pre-parsed candles — run it through
      // the same parser as the live path.
      const raw = await deps.readSnapshot<unknown>(`ohlcv-${address}.json`);
      const candles = parseOhlcvResponse(raw);
      return { candles };
    } catch {
      // Snapshot missing/malformed for this address — degrade cleanly, never throw.
      return UNAVAILABLE;
    }
  }

  try {
    const raw = await deps.fetchCG<unknown>(
      `/onchain/networks/solana/pools/${address}/ohlcv/hour`,
      { aggregate: "1" }
    );
    const candles = parseOhlcvResponse(raw);
    return { candles };
  } catch (err) {
    console.warn(
      `ohlcv: failed to fetch/parse OHLCV for pool ${address}: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return UNAVAILABLE;
  }
}
