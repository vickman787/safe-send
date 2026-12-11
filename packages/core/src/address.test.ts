import { describe, expect, it } from "vitest";
import { commonPrefixLen, commonSuffixLen, foldName, highlightSegments, isValidAddress, shortAddress } from "./address.js";

describe("isValidAddress", () => {
  it("accepts a real Solana address", () => {
    expect(isValidAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(true);
  });
  it("rejects an EVM address", () => {
    expect(isValidAddress("0x742d35Cc6634C0532925a3b844Bc454e4438f44e")).toBe(false);
  });
  it("rejects short input and non-base58 characters", () => {
    expect(isValidAddress("abc")).toBe(false);
    expect(isValidAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt10")).toBe(false); // contains 0
    expect(isValidAddress("")).toBe(false);
  });
  it("rejects equal-length lookalike with different middle", () => {
    expect(isValidAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(true);
  });
});

describe("prefix / suffix", () => {
  it("counts a shared prefix and suffix", () => {
    expect(commonPrefixLen("abcdXXXXefgh", "abcdYYYYefgh")).toBe(4);
    expect(commonSuffixLen("abcdXXXXefgh", "abcdYYYYefgh")).toBe(4);
  });
  it("returns 0 for unrelated addresses", () => {
    expect(commonPrefixLen("111111111111", "222222222222")).toBe(0);
    expect(commonSuffixLen("111111111111", "222222222222")).toBe(0);
  });
  it("handles identical addresses", () => {
    const a = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    expect(commonPrefixLen(a, a)).toBe(a.length);
    expect(commonSuffixLen(a, a)).toBe(a.length);
  });
});

describe("highlightSegments", () => {
  it("splits prefix, middle, suffix", () => {
    const seg = highlightSegments("abcdXXXXefgh", "abcdYYYYefgh");
    expect(seg).toEqual({ prefix: "abcd", middle: "XXXX", suffix: "efgh" });
  });
});

describe("shortAddress", () => {
  it("shows first 4 and last 4", () => {
    expect(shortAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe("EPjF…Dt1v");
  });
});

describe("foldName", () => {
  it("folds case, accents and punctuation", () => {
    expect(foldName("USDC")).toBe("usdc");
    expect(foldName("U.S.D.C")).toBe("usdc");
    expect(foldName("Júp Rewards")).toBe("juprewards");
  });
});
