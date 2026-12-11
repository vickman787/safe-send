/**
 * Milestone 0 verification script. Checks, without inventing results:
 *  - whether COINGECKO_API_KEY / SOLANA_RPC_URL are set (reports, never prints a key)
 *  - Solana RPC is reachable (getHealth, no key needed)
 *  - if a CoinGecko key is set: /ping + /coins/list?include_platform=true shape
 * Run: npm run verify --workspace=@safe-send/api
 * Exit 0 when everything checked passes; exit 1 on a live failure.
 * Without a key, the CoinGecko checks are skipped and reported as skipped.
 */
import { CoinGeckoClient } from "./coingecko.js";
import { SolanaRpc } from "./solana.js";

const key = process.env.COINGECKO_API_KEY;
const rpcUrl = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

console.log("Safe Send API verification");
console.log(`- COINGECKO_API_KEY set: ${Boolean(key)}`);
console.log(`- SOLANA_RPC_URL: ${rpcUrl.replace(/api_key=[^&]*/i, "api_key=***")}`);

let failed = false;
try {
  const rpc = new SolanaRpc(rpcUrl);
  const health = await rpc.getHealth();
  console.log(`- Solana RPC getHealth: ${health}`);
} catch (e) {
  failed = true;
  console.log(`- Solana RPC getHealth FAILED: ${e instanceof Error ? e.message : String(e)}`);
}

if (key) {
  const cg = new CoinGeckoClient(key);
  const ok = await cg.ping();
  console.log(`- CoinGecko /ping: ${ok ? "ok" : "FAILED"}`);
  if (!ok) failed = true;
  try {
    const coins = await cg.coinsList();
    const usdc = coins.find((c) => c.symbol === "USDC");
    console.log(`- /coins/list: ${coins.length} Solana coins; USDC mint = ${usdc?.solanaMint ?? "NOT FOUND"}`);
    if (usdc?.solanaMint !== "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v") {
      console.log("  WARNING: USDC mint differs from the seed list — CoinGecko wins, update the seed.");
    }
    const info = await cg.tokenInfo("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
    console.log(`- token info (USDC): mint_authority=${info?.mintAuthority}, freeze_authority=${info?.freezeAuthority}, top10=${info?.top10HoldersPct}%`);
  } catch (e) {
    failed = true;
    console.log(`- CoinGecko calls FAILED: ${e instanceof Error ? e.message : String(e)}`);
  }
} else {
  console.log("- CoinGecko checks SKIPPED: no key set (set COINGECKO_API_KEY in .env to run them).");
}

if (failed) {
  console.log("VERIFICATION FAILED");
  process.exit(1);
}
console.log("VERIFICATION PASSED (with the skips noted above, if any)");
