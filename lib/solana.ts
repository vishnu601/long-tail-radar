import { readFile } from "node:fs/promises";
import path from "node:path";
import type { MintAuthorityStatus } from "./types";

export const DEFAULT_SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com";
export const SOLANA_RPC_TIMEOUT_MS = 5_000;
const CHECKED_TTL_MS = 300_000;
const UNKNOWN_TTL_MS = 30_000;

const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

type CacheEntry = { value: MintAuthorityStatus; expiresAt: number };

const mintCache = new Map<string, CacheEntry>();
const mintInFlight = new Map<string, Promise<MintAuthorityStatus>>();

function resolveProgram(
  programField: unknown,
  ownerField: unknown
): "spl-token" | "spl-token-2022" | null {
  if (programField === "spl-token" || programField === "spl-token-2022") {
    return programField;
  }
  if (ownerField === SPL_TOKEN_PROGRAM_ID) return "spl-token";
  if (ownerField === TOKEN_2022_PROGRAM_ID) return "spl-token-2022";
  return null;
}

function parseAuthorityField(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string" && value.length > 0) return value;
  return undefined;
}

/**
 * Parses a raw Solana JSON-RPC `getAccountInfo` (`encoding: "jsonParsed"`)
 * response for an SPL Token or Token-2022 mint account. Never throws; returns
 * `{ status: "unknown" }` on any missing, non-mint, or malformed payload.
 */
export function parseMintAccountInfo(
  mintAddress: string,
  raw: unknown
): MintAuthorityStatus {
  if (!mintAddress || typeof mintAddress !== "string") {
    return { status: "unknown", mintAddress: null, reason: "Missing mint address" };
  }
  if (typeof raw !== "object" || raw === null) {
    return { status: "unknown", mintAddress, reason: "Empty RPC response" };
  }

  const envelope = raw as Record<string, unknown>;
  if (envelope.error != null) {
    return { status: "unknown", mintAddress, reason: "Solana RPC returned an error" };
  }

  const result = envelope.result;
  if (typeof result !== "object" || result === null) {
    return { status: "unknown", mintAddress, reason: "Missing RPC result" };
  }

  const value = (result as Record<string, unknown>).value;
  if (typeof value !== "object" || value === null) {
    return { status: "unknown", mintAddress, reason: "Mint account not found" };
  }

  const account = value as Record<string, unknown>;
  const data = account.data;
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { status: "unknown", mintAddress, reason: "Account data is not jsonParsed" };
  }

  const dataObj = data as Record<string, unknown>;
  const program = resolveProgram(dataObj.program, account.owner);
  if (!program) {
    return { status: "unknown", mintAddress, reason: "Not an SPL Token or Token-2022 mint" };
  }

  const parsed = dataObj.parsed;
  if (typeof parsed !== "object" || parsed === null) {
    return { status: "unknown", mintAddress, reason: "Missing parsed mint payload" };
  }

  const parsedObj = parsed as Record<string, unknown>;
  if (parsedObj.type !== "mint") {
    return { status: "unknown", mintAddress, reason: "Account is not a token mint" };
  }

  const info = parsedObj.info;
  if (typeof info !== "object" || info === null) {
    return { status: "unknown", mintAddress, reason: "Missing parsed.info" };
  }

  const infoObj = info as Record<string, unknown>;
  const mintAuthority = parseAuthorityField(infoObj.mintAuthority);
  const freezeAuthority = parseAuthorityField(infoObj.freezeAuthority);

  if (mintAuthority === undefined || freezeAuthority === undefined) {
    return { status: "unknown", mintAddress, reason: "Invalid authority field in parsed.info" };
  }

  return {
    status: "checked",
    mintAddress,
    program,
    mintAuthority,
    freezeAuthority,
  };
}

export type LoadMintAuthorityDeps = {
  isDemoMode: () => boolean;
  readSnapshot: <T>(fileName: string) => Promise<T>;
  fetchRpc: (mintAddress: string, rpcUrl: string) => Promise<unknown>;
  rpcUrl?: string;
};

export async function defaultFetchMintRpc(
  mintAddress: string,
  rpcUrl: string
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SOLANA_RPC_TIMEOUT_MS);
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [mintAddress, { encoding: "jsonParsed" }],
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

async function defaultReadSnapshot<T>(fileName: string): Promise<T> {
  const snapshotDir = path.join(process.cwd(), "data", "demo-snapshot");
  const raw = await readFile(path.join(snapshotDir, fileName), "utf-8");
  return JSON.parse(raw) as T;
}

function getRpcUrl(override?: string): string {
  const trimmed = (override ?? process.env.SOLANA_RPC_URL ?? "").trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_SOLANA_RPC_URL;
}

/**
 * Loads mint & freeze authority status without using the module-level cache
 * (useful for deterministic unit tests). Never throws.
 */
export async function loadMintAuthority(
  mintAddress: string | null | undefined,
  deps: LoadMintAuthorityDeps
): Promise<MintAuthorityStatus> {
  if (!mintAddress || typeof mintAddress !== "string") {
    return { status: "unknown", mintAddress: null, reason: "Base token mint unavailable" };
  }

  if (deps.isDemoMode()) {
    try {
      const raw = await deps.readSnapshot<unknown>(`mint-${mintAddress}.json`);
      return parseMintAccountInfo(mintAddress, raw);
    } catch {
      return {
        status: "unknown",
        mintAddress,
        reason: "Mint snapshot unavailable",
      };
    }
  }

  try {
    const raw = await deps.fetchRpc(mintAddress, getRpcUrl(deps.rpcUrl));
    return parseMintAccountInfo(mintAddress, raw);
  } catch (err) {
    return {
      status: "unknown",
      mintAddress,
      reason: err instanceof Error ? err.message : "Solana RPC request failed",
    };
  }
}

/**
 * Cached, single-flight mint & freeze authority lookup.
 * - Uses `data/demo-snapshot/mint-<mint>.json` when `DEMO_MODE=1`.
 * - Otherwise queries `SOLANA_RPC_URL` (default `https://api.mainnet-beta.solana.com`)
 *   with a 5s timeout.
 * - Caches checked results for 5 minutes and unknown results for 30s.
 * - Never throws or blocks callers on RPC failure.
 */
export async function getMintAuthority(
  mintAddress: string | null | undefined
): Promise<MintAuthorityStatus> {
  if (!mintAddress || typeof mintAddress !== "string") {
    return { status: "unknown", mintAddress: null, reason: "Base token mint unavailable" };
  }

  const demo = process.env.DEMO_MODE === "1";
  const cacheKey = `${demo ? "demo" : "live"}:${mintAddress}`;
  const hit = mintCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value;
  }

  const pending = mintInFlight.get(cacheKey);
  if (pending) return pending;

  const promise = loadMintAuthority(mintAddress, {
    isDemoMode: () => demo,
    readSnapshot: defaultReadSnapshot,
    fetchRpc: defaultFetchMintRpc,
  })
    .then((status) => {
      const ttl = status.status === "checked" ? CHECKED_TTL_MS : UNKNOWN_TTL_MS;
      mintCache.set(cacheKey, { value: status, expiresAt: Date.now() + ttl });
      return status;
    })
    .finally(() => {
      mintInFlight.delete(cacheKey);
    });

  mintInFlight.set(cacheKey, promise);
  return promise;
}

/** Clears the in-memory mint cache (for tests). */
export function clearMintAuthorityCache(): void {
  mintCache.clear();
  mintInFlight.clear();
}
