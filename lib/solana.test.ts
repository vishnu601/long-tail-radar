import test from "node:test";
import assert from "node:assert/strict";
import {
  clearMintAuthorityCache,
  DEFAULT_SOLANA_RPC_URL,
  getMintAuthority,
  loadMintAuthority,
  parseMintAccountInfo,
  type LoadMintAuthorityDeps,
} from "./solana.ts";

const MINT = "9GtoJMmgd66NWGDJ7KEHFBbZ1pERVNT182hTi3bGPRbx";
const AUTH_A = "BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG";
const AUTH_B = "7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar";

function makeMintRpcResponse(opts: {
  program?: string;
  owner?: string;
  type?: string;
  mintAuthority?: unknown;
  freezeAuthority?: unknown;
}) {
  return {
    jsonrpc: "2.0",
    id: 1,
    result: {
      context: { slot: 123 },
      value: {
        owner: opts.owner ?? "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        data: {
          program: opts.program ?? "spl-token",
          parsed: {
            type: opts.type ?? "mint",
            info: {
              decimals: 6,
              isInitialized: true,
              mintAuthority: "mintAuthority" in opts ? opts.mintAuthority : null,
              freezeAuthority: "freezeAuthority" in opts ? opts.freezeAuthority : null,
              supply: "1000000",
            },
          },
        },
      },
    },
  };
}

test("parseMintAccountInfo: SPL Token mint with both authorities revoked", () => {
  const raw = makeMintRpcResponse({
    program: "spl-token",
    mintAuthority: null,
    freezeAuthority: null,
  });
  const parsed = parseMintAccountInfo(MINT, raw);
  assert.deepEqual(parsed, {
    status: "checked",
    mintAddress: MINT,
    program: "spl-token",
    mintAuthority: null,
    freezeAuthority: null,
  });
});

test("parseMintAccountInfo: Token-2022 mint with both authorities revoked", () => {
  const raw = makeMintRpcResponse({
    program: "spl-token-2022",
    owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
    mintAuthority: null,
    freezeAuthority: null,
  });
  const parsed = parseMintAccountInfo(MINT, raw);
  assert.deepEqual(parsed, {
    status: "checked",
    mintAddress: MINT,
    program: "spl-token-2022",
    mintAuthority: null,
    freezeAuthority: null,
  });
});

test("parseMintAccountInfo: active mintAuthority and active freezeAuthority", () => {
  const raw = makeMintRpcResponse({
    program: "spl-token-2022",
    mintAuthority: AUTH_A,
    freezeAuthority: AUTH_B,
  });
  const parsed = parseMintAccountInfo(MINT, raw);
  assert.equal(parsed.status, "checked");
  if (parsed.status === "checked") {
    assert.equal(parsed.mintAuthority, AUTH_A);
    assert.equal(parsed.freezeAuthority, AUTH_B);
    assert.equal(parsed.program, "spl-token-2022");
  }
});

test("parseMintAccountInfo: returns unknown on RPC error envelope", () => {
  const parsed = parseMintAccountInfo(MINT, {
    jsonrpc: "2.0",
    error: { code: -32602, message: "Invalid param" },
  });
  assert.equal(parsed.status, "unknown");
});

test("parseMintAccountInfo: returns unknown when account value is null", () => {
  const parsed = parseMintAccountInfo(MINT, {
    jsonrpc: "2.0",
    result: { context: { slot: 1 }, value: null },
  });
  assert.equal(parsed.status, "unknown");
});

test("parseMintAccountInfo: returns unknown for non-jsonParsed base64 data", () => {
  const parsed = parseMintAccountInfo(MINT, {
    jsonrpc: "2.0",
    result: {
      value: {
        owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        data: ["AAAA", "base64"],
      },
    },
  });
  assert.equal(parsed.status, "unknown");
});

test("parseMintAccountInfo: returns unknown for non-mint parsed type or non-token program", () => {
  const nonMint = parseMintAccountInfo(MINT, makeMintRpcResponse({ type: "account" }));
  assert.equal(nonMint.status, "unknown");

  const wrongProg = parseMintAccountInfo(
    MINT,
    makeMintRpcResponse({ program: "system", owner: "11111111111111111111111111111111" })
  );
  assert.equal(wrongProg.status, "unknown");
});

test("parseMintAccountInfo: returns unknown when authority field has invalid type", () => {
  const parsed = parseMintAccountInfo(
    MINT,
    makeMintRpcResponse({ mintAuthority: 12345 })
  );
  assert.equal(parsed.status, "unknown");
});

test("loadMintAuthority: live mode uses DEFAULT_SOLANA_RPC_URL and returns checked on valid RPC", async () => {
  let seenUrl = "";
  const deps: LoadMintAuthorityDeps = {
    isDemoMode: () => false,
    readSnapshot: async () => {
      throw new Error("should not read snapshot in live mode");
    },
    fetchRpc: async (_mint, url) => {
      seenUrl = url;
      return makeMintRpcResponse({ program: "spl-token", mintAuthority: AUTH_A });
    },
  };

  const res = await loadMintAuthority(MINT, deps);
  assert.equal(seenUrl, DEFAULT_SOLANA_RPC_URL);
  assert.equal(res.status, "checked");
  if (res.status === "checked") {
    assert.equal(res.mintAuthority, AUTH_A);
    assert.equal(res.freezeAuthority, null);
  }
});

test("loadMintAuthority: live mode returns unknown (never throws) on RPC failure", async () => {
  const deps: LoadMintAuthorityDeps = {
    isDemoMode: () => false,
    readSnapshot: async () => {
      throw new Error("unused");
    },
    fetchRpc: async () => {
      throw new Error("network timeout");
    },
  };

  const res = await loadMintAuthority(MINT, deps);
  assert.equal(res.status, "unknown");
  assert.equal(res.mintAddress, MINT);
});

test("loadMintAuthority: demo mode reads snapshot and falls back to unknown if missing", async () => {
  const depsFound: LoadMintAuthorityDeps = {
    isDemoMode: () => true,
    readSnapshot: async (fileName) => {
      assert.equal(fileName, `mint-${MINT}.json`);
      return makeMintRpcResponse({ program: "spl-token-2022" });
    },
    fetchRpc: async () => {
      throw new Error("should not call live RPC in demo mode");
    },
  };
  const ok = await loadMintAuthority(MINT, depsFound);
  assert.equal(ok.status, "checked");

  const depsMissing: LoadMintAuthorityDeps = {
    isDemoMode: () => true,
    readSnapshot: async () => {
      throw new Error("ENOENT");
    },
    fetchRpc: async () => {
      throw new Error("should not call live RPC in demo mode");
    },
  };
  const missing = await loadMintAuthority(MINT, depsMissing);
  assert.equal(missing.status, "unknown");
});

test("loadMintAuthority: returns unknown when mintAddress is null or empty", async () => {
  const deps: LoadMintAuthorityDeps = {
    isDemoMode: () => false,
    readSnapshot: async () => ({}),
    fetchRpc: async () => ({}),
  };
  const res = await loadMintAuthority(null, deps);
  assert.equal(res.status, "unknown");
  assert.equal(res.mintAddress, null);
});

test("getMintAuthority: loads recorded DEMO_MODE snapshot cleanly and caches", async () => {
  const prevDemo = process.env.DEMO_MODE;
  process.env.DEMO_MODE = "1";
  clearMintAuthorityCache();
  try {
    const first = await getMintAuthority(MINT);
    const second = await getMintAuthority(MINT);
    assert.equal(first.status, "checked");
    if (first.status === "checked") {
      assert.equal(first.program, "spl-token-2022");
      assert.equal(first.mintAuthority, null);
      assert.equal(first.freezeAuthority, null);
    }
    assert.deepEqual(second, first);
  } finally {
    clearMintAuthorityCache();
    if (prevDemo === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = prevDemo;
  }
});
