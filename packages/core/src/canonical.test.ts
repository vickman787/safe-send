import { describe, expect, it } from "vitest";
import { findCanonicalByMint, isImpostorMint, SEED_CANONICAL, type CanonicalCoin } from "./canonical.js";

describe("canonical mints", () => {
  it("knows the real USDC mint", () => {
    const usdc = findCanonicalByMint(SEED_CANONICAL, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
    expect(usdc?.symbol).toBe("USDC");
  });
  it("flags a fake USDC mint as an impostor", () => {
    const impostor = isImpostorMint(SEED_CANONICAL, "USDC", "USD Coin", "FakeMint1111111111111111111111111111111111");
    expect(impostor?.symbol).toBe("USDC");
  });
  it("does not flag the real mint", () => {
    expect(isImpostorMint(SEED_CANONICAL, "USDC", "USD Coin", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBeUndefined();
  });
  it("matches symbols case-insensitively", () => {
    expect(isImpostorMint(SEED_CANONICAL, "usdc", undefined, "FakeMint1111111111111111111111111111111111")?.symbol).toBe("USDC");
  });
  it("does not flag an unknown symbol", () => {
    expect(isImpostorMint(SEED_CANONICAL, "NOTACOIN", "Not A Coin", "SomeMint11111111111111111111111111111111")).toBeUndefined();
  });
});

describe("duplicate symbols in the CoinGecko list (fix 1)", () => {
  const REAL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const BRIDGED_USDC = "F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1";
  const REAL_USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
  // Bridged variant first, exactly as CoinGecko list order produced live.
  const dupUsdc: CanonicalCoin[] = [
    { id: "bridged-usdc-example", symbol: "USDC", name: "Bridged USD Coin", solanaMint: BRIDGED_USDC },
    { id: "usd-coin", symbol: "USDC", name: "USD Coin", solanaMint: REAL_USDC },
  ];
  const dupUsdt: CanonicalCoin[] = [
    { id: "bridged-usdt-example", symbol: "USDT", name: "Bridged Tether", solanaMint: "BridgedUsdtMint111111111111111111111111111" },
    { id: "tether", symbol: "USDT", name: "Tether", solanaMint: REAL_USDT },
  ];

  it("does not flag real USDC when a bridged USDC is listed first", () => {
    expect(isImpostorMint(dupUsdc, "USDC", "USD Coin", REAL_USDC)).toBeUndefined();
  });
  it("flags an unlisted USDC and reports the preferred real mint, not the bridged one", () => {
    const impostor = isImpostorMint(dupUsdc, "USDC", "USD Coin", "FakeMint1111111111111111111111111111111111");
    expect(impostor?.id).toBe("usd-coin");
    expect(impostor?.solanaMint).toBe(REAL_USDC);
  });
  it("does not flag real USDT when tether is listed second", () => {
    expect(isImpostorMint(dupUsdt, "USDT", "Tether", REAL_USDT)).toBeUndefined();
    const impostor = isImpostorMint(dupUsdt, "USDT", "Tether", "FakeMint1111111111111111111111111111111111");
    expect(impostor?.solanaMint).toBe(REAL_USDT);
  });
  it("does not flag a listed long-tail token whose symbol collides with another listed coin", () => {
    const coins: CanonicalCoin[] = [
      { id: "alpha-one", symbol: "ALPHA", name: "Alpha One", solanaMint: "AlphaOneMint111111111111111111111111111111" },
      { id: "alpha-two", symbol: "ALPHA", name: "Alpha Two", solanaMint: "AlphaTwoMint111111111111111111111111111111" },
    ];
    expect(isImpostorMint(coins, "ALPHA", "Alpha Two", "AlphaTwoMint111111111111111111111111111111")).toBeUndefined();
    // No preferred candidate: skip the impostor claim rather than guess.
    expect(isImpostorMint(coins, "ALPHA", "Alpha", "FakeMint1111111111111111111111111111111111")).toBeUndefined();
  });
});
