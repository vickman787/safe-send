import { describe, expect, it } from "vitest";
import { findCanonicalByMint, isImpostorMint, SEED_CANONICAL } from "./canonical.js";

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
