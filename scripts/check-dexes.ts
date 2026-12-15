// Wave 0 live sanity check (per PLAN.md D1: the one deliberate live call
// before DEMO_MODE snapshots exist). Confirms the Solana network id and
// lists its DEX ids so Wave 1+ packets don't build on unverified guesses.
import { fetchCG } from "../lib/coingecko.ts";

type DexesResponse = { data: { id: string; attributes: { name: string } }[] };

async function main() {
  const res = await fetchCG<DexesResponse>("/onchain/networks/solana/dexes");
  const ids = res.data.map((d) => d.id);
  console.log("Solana network id: solana (confirmed reachable)");
  console.log("DEX ids:", ids.join(", "));
}

main().catch((err) => {
  console.error("check-dexes failed:", err);
  process.exit(1);
});
