import test from "node:test";
import assert from "node:assert/strict";
import { parseOhlcvResponse, loadOhlcv, type LoadOhlcvDeps } from "./ohlcv.ts";

test("parseOhlcvResponse: maps a valid raw response to Candle[]", () => {
  const raw = {
    data: {
      attributes: {
        ohlcv_list: [
          [1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4],
          [1765712400, 0.0042, 0.0046, 0.004, 0.0043, 9000],
        ],
      },
    },
  };

  const candles = parseOhlcvResponse(raw);
  assert.deepEqual(candles, [
    [1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4],
    [1765712400, 0.0042, 0.0046, 0.004, 0.0043, 9000],
  ]);
});

test("parseOhlcvResponse: throws on malformed response (missing ohlcv_list)", () => {
  assert.throws(() => parseOhlcvResponse({ data: { attributes: {} } }));
});

test("parseOhlcvResponse: throws on malformed response (not an object)", () => {
  assert.throws(() => parseOhlcvResponse(null));
  assert.throws(() => parseOhlcvResponse("not json"));
});

test("parseOhlcvResponse: throws when an entry is not a 6-tuple of numbers", () => {
  const raw = {
    data: {
      attributes: {
        ohlcv_list: [[1765708800, 0.0041, 0.0045, 0.0039, 0.0042]], // only 5 fields
      },
    },
  };
  assert.throws(() => parseOhlcvResponse(raw));
});

test("loadOhlcv: live-mode, fetchCG rejects -> { unavailable: true } (route-level try/catch)", async () => {
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => false,
    fetchCG: async () => {
      throw new Error("simulated network failure");
    },
    readSnapshot: async () => {
      throw new Error("should not be called in live mode");
    },
  };

  const result = await loadOhlcv("BOGUS_ADDRESS", deps);
  assert.deepEqual(result, { unavailable: true });
});

test("loadOhlcv: live-mode, fetchCG resolves with malformed shape -> { unavailable: true }", async () => {
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => false,
    fetchCG: async () => ({ unexpected: "shape" }),
    readSnapshot: async () => {
      throw new Error("should not be called in live mode");
    },
  };

  const result = await loadOhlcv("BOGUS_ADDRESS", deps);
  assert.deepEqual(result, { unavailable: true });
});

test("loadOhlcv: live-mode, fetchCG resolves with a valid shape -> { candles }", async () => {
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => false,
    fetchCG: async () => ({
      data: {
        attributes: {
          ohlcv_list: [[1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4]],
        },
      },
    }),
    readSnapshot: async () => {
      throw new Error("should not be called in live mode");
    },
  };

  const result = await loadOhlcv("SOME_ADDRESS", deps);
  assert.deepEqual(result, {
    candles: [[1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4]],
  });
});

test("loadOhlcv: demo mode, missing snapshot file -> { unavailable: true }", async () => {
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => true,
    fetchCG: async () => {
      throw new Error("should not be called in demo mode");
    },
    readSnapshot: async () => {
      throw new Error("ENOENT: no such file");
    },
  };

  const result = await loadOhlcv("NO_SNAPSHOT_ADDRESS", deps);
  assert.deepEqual(result, { unavailable: true });
});

test("loadOhlcv: demo mode, snapshot present -> { candles }", async () => {
  // Snapshot files store the raw CoinGecko envelope verbatim, same shape
  // as the live API response — not pre-parsed candles.
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => true,
    fetchCG: async () => {
      throw new Error("should not be called in demo mode");
    },
    readSnapshot: async () => ({
      data: {
        attributes: {
          ohlcv_list: [[1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4]],
        },
      },
    }),
  };

  const result = await loadOhlcv("SNAPSHOT_ADDRESS", deps);
  assert.deepEqual(result, {
    candles: [[1765708800, 0.0041, 0.0045, 0.0039, 0.0042, 18213.4]],
  });
});

test("loadOhlcv: demo mode, snapshot present but malformed -> { unavailable: true }", async () => {
  const deps: LoadOhlcvDeps = {
    isDemoMode: () => true,
    fetchCG: async () => {
      throw new Error("should not be called in demo mode");
    },
    readSnapshot: async () => ({ not: "the right shape" }),
  };

  const result = await loadOhlcv("SNAPSHOT_ADDRESS", deps);
  assert.deepEqual(result, { unavailable: true });
});
