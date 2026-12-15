/**
 * One-time / refresh script to capture real CoinGecko Demo API responses into
 * data/demo-snapshot/*.json for DEMO_MODE=1 playback.
 *
 * Usage:
 *   node --env-file=.env --experimental-strip-types scripts/generate-demo-snapshot.ts
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CoinGeckoError, fetchCG } from "../lib/coingecko.ts";

type NewPoolAttributes = {
  address: string;
  name?: string;
  pool_created_at?: string;
  reserve_in_usd?: string | number | null;
  fdv_usd?: string | number | null;
  volume_usd?: { h24?: string | number | null };
  price_change_percentage?: { h24?: string | number | null };
};

type NewPoolResource = {
  id: string;
  type: string;
  attributes: NewPoolAttributes;
  relationships?: {
    base_token?: { data?: { id?: string } };
  };
};

type NewPoolsResponse = {
  data: NewPoolResource[];
};

const SNAPSHOT_DIR = path.join(process.cwd(), "data", "demo-snapshot");
const DEFAULT_SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com";

async function loadDotEnvIfNeeded(): Promise<void> {
  if (process.env.COINGECKO_API_KEY) return;
  try {
    const raw = await readFile(path.join(process.cwd(), ".env"), "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env is optional if environment variables are already set.
  }
}

function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Scores a raw pool heuristically into a rough risk bucket so the 3 picked
 * snapshot pools span High, Medium, and Low risk characteristics.
 */
function estimateRoughRisk(pool: NewPoolResource): number {
  const attrs = pool.attributes;
  const liq = toNum(attrs.reserve_in_usd) ?? 0;
  const fdv = toNum(attrs.fdv_usd);
  const vol = toNum(attrs.volume_usd?.h24) ?? 0;
  const chg = Math.abs(toNum(attrs.price_change_percentage?.h24) ?? 0);
  const ageHours = attrs.pool_created_at
    ? (Date.now() - Date.parse(attrs.pool_created_at)) / 3_600_000
    : 0;

  let score = 0;
  if (liq < 5_000) score += 3;
  else if (liq < 25_000) score += 1.5;

  if (ageHours < 2) score += 2;
  else if (ageHours < 12) score += 1;

  if (fdv !== null && liq > 0 && fdv / liq > 50) score += 2;
  if (liq > 0 && vol / liq > 10) score += 1.5;
  if (chg > 100) score += 1.5;

  return score;
}

function pickThreePools(pools: NewPoolResource[]): NewPoolResource[] {
  const valid = pools.filter((p) => Boolean(p.attributes?.address));
  if (valid.length <= 3) return valid;

  const ranked = [...valid].sort(
    (a, b) => estimateRoughRisk(b) - estimateRoughRisk(a)
  );

  const high = ranked[0];
  const low = ranked[ranked.length - 1];
  const midIndex = Math.floor(ranked.length / 2);
  const medium =
    ranked.find(
      (p, idx) =>
        idx >= Math.max(1, midIndex - 2) &&
        p.attributes.address !== high.attributes.address &&
        p.attributes.address !== low.attributes.address
    ) ?? ranked[midIndex];

  return [high, medium, low];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function writeJson(fileName: string, data: unknown): Promise<void> {
  const target = path.join(SNAPSHOT_DIR, fileName);
  await writeFile(target, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

function extractBaseMint(pool: NewPoolResource): string | null {
  const id = pool.relationships?.base_token?.data?.id;
  if (typeof id !== "string") return null;
  if (id.startsWith("solana_")) {
    const mint = id.slice("solana_".length);
    return mint.length > 0 ? mint : null;
  }
  return null;
}

async function fetchMintAccountInfoRpc(
  mint: string,
  rpcUrl: string
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [mint, { encoding: "jsonParsed" }],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Solana RPC HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function captureMintSnapshots(pools: NewPoolResource[]): Promise<void> {
  const rpcUrl =
    (process.env.SOLANA_RPC_URL ?? "").trim() || DEFAULT_SOLANA_RPC_URL;
  const mints = Array.from(
    new Set(
      pools
        .map(extractBaseMint)
        .filter((mint): mint is string => mint !== null)
    )
  );
  console.log(`Capturing Solana RPC getAccountInfo for ${mints.length} mints via ${rpcUrl} ...`);
  for (const mint of mints) {
    await sleep(350);
    const rpcResponse = await fetchMintAccountInfoRpc(mint, rpcUrl);
    await writeJson(`mint-${mint}.json`, rpcResponse);
    console.log(`Saved mint-${mint}.json`);
  }
}

async function main(): Promise<void> {
  await loadDotEnvIfNeeded();
  await mkdir(SNAPSHOT_DIR, { recursive: true });

  const mintsOnly = process.argv.includes("--mints-only");
  let newPools: NewPoolsResponse;

  if (mintsOnly) {
    const raw = await readFile(path.join(SNAPSHOT_DIR, "new-pools.json"), "utf-8");
    newPools = JSON.parse(raw) as NewPoolsResponse;
    console.log(`Loaded existing new-pools.json (${newPools.data?.length ?? 0} pools)`);
    await captureMintSnapshots(newPools.data ?? []);
    return;
  }

  if (!process.env.COINGECKO_API_KEY) {
    throw new Error("COINGECKO_API_KEY is not set in environment or .env");
  }

  console.log("Fetching /onchain/networks/solana/new_pools?page=1 ...");
  newPools = await fetchCG<NewPoolsResponse>(
    "/onchain/networks/solana/new_pools",
    { page: "1" }
  );
  await writeJson("new-pools.json", newPools);
  console.log(`Saved new-pools.json (${newPools.data?.length ?? 0} pools)`);

  const picked = pickThreePools(newPools.data ?? []);
  console.log(
    "Picked 3 pools (High -> Medium -> Low heuristic):",
    picked.map((p) => ({
      address: p.attributes.address,
      name: p.attributes.name,
      reserve_in_usd: p.attributes.reserve_in_usd,
      fdv_usd: p.attributes.fdv_usd,
      pool_created_at: p.attributes.pool_created_at,
      roughScore: estimateRoughRisk(p),
    }))
  );

  for (const item of picked) {
    const address = item.attributes.address;
    await sleep(400);

    console.log(`Fetching pool details for ${address} ...`);
    const poolDetail = await fetchCG<unknown>(
      `/onchain/networks/solana/pools/${encodeURIComponent(address)}`
    );
    await writeJson(`pool-${address}.json`, poolDetail);
    console.log(`Saved pool-${address}.json`);

    await sleep(400);

    console.log(`Fetching hourly OHLCV for ${address} ...`);
    try {
      const ohlcv = await fetchCG<unknown>(
        `/onchain/networks/solana/pools/${encodeURIComponent(address)}/ohlcv/hour`,
        { aggregate: "1" }
      );
      await writeJson(`ohlcv-${address}.json`, ohlcv);
      console.log(`Saved ohlcv-${address}.json`);
    } catch (err) {
      if (err instanceof CoinGeckoError) {
        console.warn(
          `Skipping ohlcv-${address}.json (CoinGecko HTTP ${err.status ?? "error"})`
        );
      } else {
        console.warn(`Skipping ohlcv-${address}.json:`, err);
      }
    }
  }

  await captureMintSnapshots(newPools.data ?? []);
}

main().catch((err) => {
  console.error("generate-demo-snapshot failed:", err);
  process.exit(1);
});
