import { describe, expect, it } from "vitest";
import { balanceOfMint, formatTokenAmount, isInsufficient } from "./balance";

describe("formatTokenAmount", () => {
  it("formats stablecoin balances plainly", () => {
    expect(formatTokenAmount(12.5)).toBe("12.5");
    expect(formatTokenAmount(0.05)).toBe("0.05");
    expect(formatTokenAmount(0)).toBe("0");
    expect(formatTokenAmount(1234.5678912)).toBe("1,234.567891");
  });
  it("keeps tiny dust readable", () => {
    expect(formatTokenAmount(0.000001)).toBe("0.000001");
    expect(formatTokenAmount(0.0000001)).toBe("1.00e-7");
  });
});

describe("isInsufficient", () => {
  it("flags an amount above the balance", () => {
    expect(isInsufficient(10, 0.05)).toBe(true);
    expect(isInsufficient(0.06, 0.05)).toBe(true);
  });
  it("allows amounts within the balance, including exactly all of it", () => {
    expect(isInsufficient(0.05, 0.05)).toBe(false);
    expect(isInsufficient(1, 12.5)).toBe(false);
  });
  it("never blocks when the balance is unknown or the amount is invalid", () => {
    expect(isInsufficient(10, null)).toBe(false);
    expect(isInsufficient(0, 0)).toBe(false);
    expect(isInsufficient(Number.NaN, 0)).toBe(false);
  });
});

describe("balanceOfMint", () => {
  it("sums token accounts for one mint and returns 0 when there is no account", () => {
    const rows = [
      { mint: "USDT", amount: 0.05 },
      { mint: "USDT", amount: 1 },
      { mint: "USDC", amount: 3 },
    ];
    expect(balanceOfMint(rows, "USDT")).toBeCloseTo(1.05);
    expect(balanceOfMint(rows, "SOL")).toBe(0);
    expect(balanceOfMint([], "USDT")).toBe(0);
  });
});
