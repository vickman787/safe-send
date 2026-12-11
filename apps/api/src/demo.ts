import { runChecks, scanWallet, SEED_CANONICAL } from "@safe-send/core";
import type { RunChecksOutput, ScanResult, TokenInfoInput } from "@safe-send/core";

/**
 * Clearly labelled demo fixture (spec §7 until the real demo wallets exist in
 * Milestone 5). These addresses are illustrative strings used to show the UI;
 * they are NOT a real poisoning case. Every response that uses them carries
 * demo: true and the UI labels it "Demo data — not a real poisoning case".
 */
export const DEMO = {
  me: "MeM7QkR2tYx9wZs4BnC8dF5gHjL3vA6pQ2wE",
  ada: "AdaS7QmK9p2XvRt4wYz8BnC3dF6gHjL5sAxK9p",
  lookalike: "Ada5PmQ8r2TzYw1xCv4BnM7kF3gHjL9sD6v9p",
  usdcMint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  fakeUsdcMint: "Fake1111111111111111111111111111111111111",
};

const USDC_INFO = {
  mint: DEMO.usdcMint, name: "USD Coin", symbol: "USDC", coingeckoCoinId: "usd-coin",
  priceUsd: 1, liquidityUsd: 500_000_000,
  mintAuthorityRevoked: true, freezeAuthorityRevoked: true, top10HoldersPct: 20,
};

export function demoCheck(): RunChecksOutput & { demo: true } {
  const out = runChecks({
    recipient: DEMO.lookalike, mint: DEMO.usdcMint, amount: 10, currency: "USD",
    trusted: [{ address: DEMO.ada, name: "Ada's Shop", lastPaidAt: "2026-12-02T10:00:00Z", lastPaidSymbol: "USDC", lastPaidUsd: 10, source: "history" }],
    incoming: [{ from: DEMO.lookalike, to: DEMO.me, symbol: "USDC", amount: 0.000001, amountUsd: 0.000001, timestamp: "2026-12-02T10:03:00Z" }],
    outgoingToTrusted: [{ from: DEMO.me, to: DEMO.ada, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z" }],
    tokenInfo: USDC_INFO,
    recipientStats: { address: DEMO.lookalike, receivedNonDustCount: 0, sentCount: 1, sentToDistinctCount: 1, onlyTinySends: true },
    canonical: SEED_CANONICAL, historyAvailable: true,
    now: Date.parse("2026-12-02T10:05:00Z"),
  });
  return { ...out, demo: true as const };
}

export function demoScan(): ScanResult & { demo: true } {
  const out = scanWallet({
    owner: DEMO.me, windowDays: 90,
    incoming: [{ from: DEMO.lookalike, to: DEMO.me, symbol: "USDC", amount: 0.000001, amountUsd: 0.000001, timestamp: "2026-12-02T10:03:00Z" }],
    outgoing: [{ from: DEMO.me, to: DEMO.ada, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z" }],
    heldTokens: [
      { mint: DEMO.usdcMint, symbol: "USDC", name: "USD Coin", amount: 100 },
      { mint: DEMO.fakeUsdcMint, symbol: "USDC", name: "USD Coin", amount: 5000 },
    ],
    tokenInfos: new Map<string, TokenInfoInput>([
      [DEMO.usdcMint, USDC_INFO],
      [DEMO.fakeUsdcMint, { mint: DEMO.fakeUsdcMint, name: "USD Coin", symbol: "USDC", priceUsd: null, liquidityUsd: 0 }],
    ]),
    canonical: SEED_CANONICAL, historyAvailable: true,
  });
  return { ...out, demo: true as const };
}
