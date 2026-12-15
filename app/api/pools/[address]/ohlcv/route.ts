import { NextResponse } from "next/server";
import { fetchCG } from "@/lib/coingecko";
import { getCached } from "@/lib/cache";
import { isDemoMode, readSnapshot } from "@/lib/demoSnapshot";
import { loadOhlcv } from "@/lib/ohlcv";
import type { OhlcvResult } from "@/lib/types";

const UNAVAILABLE: OhlcvResult = { unavailable: true };

export async function GET(
  _request: Request,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;

  let result: OhlcvResult;
  try {
    result = await getCached(`ohlcv:${address}`, 300_000, () =>
      loadOhlcv(address, { fetchCG, isDemoMode, readSnapshot })
    );
  } catch (err) {
    // Belt-and-suspenders: even a cache/loader-level failure must never
    // surface as a 500 to the pool detail page. loadOhlcv already
    // catches its own fetch/parse errors, but this backstops anything
    // unexpected from the cache layer too.
    console.warn(
      `ohlcv: unexpected error for pool ${address}: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    result = UNAVAILABLE;
  }

  return NextResponse.json(result, { status: 200 });
}
