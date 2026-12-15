const DEMO_BASE_URL = "https://api.coingecko.com/api/v3";
const PRO_BASE_URL = "https://pro-api.coingecko.com/api/v3";

function baseUrl(): string {
  return process.env.COINGECKO_API_PLAN === "pro" ? PRO_BASE_URL : DEMO_BASE_URL;
}

function authHeader(): Record<string, string> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return {};
  const headerName =
    process.env.COINGECKO_API_PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  return { [headerName]: key };
}

export class CoinGeckoError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "CoinGeckoError";
    this.status = status;
  }
}

/**
 * Fetches a CoinGecko REST path. `path` is relative to the plan's base URL,
 * e.g. "/onchain/networks/solana/new_pools".
 */
export async function fetchCG<T>(
  path: string,
  params?: Record<string, string>
): Promise<T> {
  const url = new URL(baseUrl() + path);
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  }
  const res = await fetch(url, { headers: authHeader() });
  if (!res.ok) {
    throw new CoinGeckoError(`CoinGecko ${res.status} for ${path}`, res.status);
  }
  return (await res.json()) as T;
}
