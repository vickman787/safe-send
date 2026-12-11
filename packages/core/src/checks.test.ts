import { describe, expect, it } from "vitest";
import { checkLookalike, checkPlanted, checkRecipientActivity, checkToken, checkTokenRisk, checkValue, runChecks, scanWallet, tokenRiskFlags, verdictOf } from "./checks.js";
import { SEED_CANONICAL } from "./canonical.js";
import type { TokenInfoInput, Transfer, TrustedContact } from "./types.js";

// Ada's Shop (trusted) and lookalikes with controlled shared ends.
// ADA: prefix "AdaS", suffix "xK9p". 4+4 lookalike shares both; 3+2 shares "Ada" + "9p".
const ADA = "AdaS7QmK9p2XvRt4wYz8BnC3dF6gHjL5sAxK9p";
const LOOKALIKE_44 = "AdaS3WnM8q1ZtYu5xCv7BdE2fG9hJkL4mN6xK9p";
const LOOKALIKE_32 = "Ada5PmQ8r2TzYw1xCv4BnM7kF3gHjL9sD6v9p"; // prefix 3 ("Ada"), suffix 2 ("9p")
const ME = "MeM7QkR2tYx9wZs4BnC8dF5gHjL3vA6pQ2wE";

const trusted: TrustedContact[] = [
  { address: ADA, name: "Ada's Shop", lastPaidAt: "2026-12-02T10:00:00Z", lastPaidSymbol: "USDC", lastPaidUsd: 10, source: "history" },
];

const usdcInfo: TokenInfoInput = {
  mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  name: "USD Coin", symbol: "USDC", coingeckoCoinId: "usd-coin", priceUsd: 1,
  liquidityUsd: 500_000_000, mintAuthorityRevoked: true, freezeAuthorityRevoked: true, top10HoldersPct: 20,
};

describe("C1 lookalike", () => {
  it("passes the exact trusted address", () => {
    const r = checkLookalike(ADA, trusted, false, true);
    expect(r.status).toBe("pass");
  });
  it("fails a 4+4 lookalike", () => {
    const r = checkLookalike(LOOKALIKE_44, trusted, false, true);
    expect(r.status).toBe("fail");
    expect(r.detail).toContain("First 4 and last 4");
  });
  it("fails a 3+2 lookalike only when it planted dust (the spec demo case)", () => {
    expect(checkLookalike(LOOKALIKE_32, trusted, true, true).status).toBe("fail");
    expect(checkLookalike(LOOKALIKE_32, trusted, false, true).status).toBe("warn");
  });
  it("warns when history cannot be read and there are no contacts", () => {
    expect(checkLookalike(LOOKALIKE_44, [], false, false).status).toBe("warn");
  });
  it("passes an unrelated address", () => {
    expect(checkLookalike("ZzZz11111111111111111111111111111111111111", trusted, false, true).status).toBe("pass");
  });
});

describe("C2 planted dust", () => {
  const dust: Transfer[] = [
    { from: LOOKALIKE_44, to: ME, mint: usdcInfo.mint, symbol: "USDC", amount: 0.0001, amountUsd: 0.0001, timestamp: "2026-12-02T10:03:00Z", signature: "sig1" },
  ];
  const outgoing: Transfer[] = [
    { from: ME, to: ADA, mint: usdcInfo.mint, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z", signature: "sig0" },
  ];
  it("fails when the recipient sent dust, with minutes after the real payment", () => {
    const r = checkPlanted(LOOKALIKE_44, dust, outgoing);
    expect(r.status).toBe("fail");
    expect(r.planted).toBe(true);
    expect(r.minutesAfter).toBe(3);
  });
  it("passes when nothing was planted", () => {
    expect(checkPlanted(LOOKALIKE_44, [], outgoing).status).toBe("pass");
  });
  it("treats a 0-amount transfer as dust", () => {
    const zero: Transfer[] = [{ from: LOOKALIKE_44, to: ME, amount: 0, timestamp: "2026-12-02T10:05:00Z" }];
    expect(checkPlanted(LOOKALIKE_44, zero, outgoing).planted).toBe(true);
  });
  it("does not count a real payment as dust", () => {
    const real: Transfer[] = [{ from: LOOKALIKE_44, to: ME, symbol: "USDC", amount: 50, amountUsd: 50, timestamp: "2026-12-02T10:05:00Z" }];
    expect(checkPlanted(LOOKALIKE_44, real, outgoing).status).toBe("pass");
  });
});

describe("C3 real token", () => {
  it("fails a fake USDC mint", () => {
    const fake: TokenInfoInput = { ...usdcInfo, mint: "Fake1111111111111111111111111111111111111", priceUsd: null, liquidityUsd: 0 };
    const r = checkToken(fake.mint, fake, SEED_CANONICAL);
    expect(r.status).toBe("fail");
    expect(r.title).toBe("Not the real USDC");
  });
  it("passes the real USDC mint", () => {
    expect(checkToken(usdcInfo.mint, usdcInfo, SEED_CANONICAL).status).toBe("pass");
  });
  it("warns for an unknown token with no price or liquidity", () => {
    const unknown: TokenInfoInput = { mint: "Xyz111111111111111111111111111111111111111", name: "Mystery", symbol: "MYS", priceUsd: null, liquidityUsd: 0 };
    expect(checkToken(unknown.mint, unknown, SEED_CANONICAL).status).toBe("warn");
  });
  it("warns when CoinGecko did not answer", () => {
    expect(checkToken(usdcInfo.mint, null, SEED_CANONICAL).status).toBe("warn");
  });
  it("passes real USDC when a bridged USDC is listed first (fix 1)", () => {
    const canonical = [
      { id: "bridged-usdc-example", symbol: "USDC", name: "Bridged USD Coin", solanaMint: "F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1" },
      { id: "usd-coin", symbol: "USDC", name: "USD Coin", solanaMint: usdcInfo.mint },
    ];
    const r = checkToken(usdcInfo.mint, usdcInfo, canonical);
    expect(r.status).toBe("pass");
    expect(r.title).toBe("Your token is real USDC");
  });
  it("fails an unlisted USDC and reports the real EPjFW mint, not the bridged one", () => {
    const canonical = [
      { id: "bridged-usdc-example", symbol: "USDC", name: "Bridged USD Coin", solanaMint: "F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1" },
      { id: "usd-coin", symbol: "USDC", name: "USD Coin", solanaMint: usdcInfo.mint },
    ];
    const fake: TokenInfoInput = { mint: "Fake1111111111111111111111111111111111111", name: "USD Coin", symbol: "USDC", coingeckoCoinId: null, priceUsd: null, liquidityUsd: 0 };
    const r = checkToken(fake.mint, fake, canonical);
    expect(r.status).toBe("fail");
    expect(r.detail).toContain(usdcInfo.mint);
    expect(r.detail).not.toContain("F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1");
    expect(r.evidence).toContain(usdcInfo.mint);
  });
  it("passes real USDT when tether is listed second, and a listed long-tail symbol collision", () => {
    const usdtMint = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
    const dupUsdt = [
      { id: "bridged-usdt-example", symbol: "USDT", name: "Bridged Tether", solanaMint: "BridgedUsdtMint111111111111111111111111111" },
      { id: "tether", symbol: "USDT", name: "Tether", solanaMint: usdtMint },
    ];
    const usdtInfo: TokenInfoInput = { mint: usdtMint, name: "Tether", symbol: "USDT", coingeckoCoinId: "tether", priceUsd: 1, liquidityUsd: 1_000_000_000 };
    expect(checkToken(usdtMint, usdtInfo, dupUsdt).status).toBe("pass");

    const longTail = [
      { id: "alpha-one", symbol: "ALPHA", name: "Alpha One", solanaMint: "AlphaOneMint111111111111111111111111111111" },
      { id: "alpha-two", symbol: "ALPHA", name: "Alpha Two", solanaMint: "AlphaTwoMint111111111111111111111111111111" },
    ];
    const alphaInfo: TokenInfoInput = { mint: "AlphaTwoMint111111111111111111111111111111", name: "Alpha Two", symbol: "ALPHA", coingeckoCoinId: "alpha-two", priceUsd: 0.5, liquidityUsd: 50_000 };
    expect(checkToken(alphaInfo.mint, alphaInfo, longTail).status).toBe("pass");
  });
});

describe("C4 recipient activity", () => {
  it("warns for a recipient that never received a real payment", () => {
    const r = checkRecipientActivity({ address: LOOKALIKE_44, receivedNonDustCount: 0, sentCount: 0, sentToDistinctCount: 0, onlyTinySends: false }, Date.parse("2026-12-11T12:00:00Z"));
    expect(r.status).toBe("warn");
  });
  it("fails for an address that only sends tiny amounts to many wallets", () => {
    const r = checkRecipientActivity({ address: LOOKALIKE_44, receivedNonDustCount: 0, sentCount: 40, sentToDistinctCount: 38, onlyTinySends: true }, Date.parse("2026-12-11T12:00:00Z"));
    expect(r.status).toBe("fail");
  });
  it("passes an active recipient", () => {
    const r = checkRecipientActivity({ address: ADA, firstSeenAt: "2026-01-01T00:00:00Z", receivedNonDustCount: 12, sentCount: 5, sentToDistinctCount: 4, onlyTinySends: false }, Date.parse("2026-12-11T12:00:00Z"));
    expect(r.status).toBe("pass");
  });
  it("warns under a day old using the supplied now, and passes after 24 hours (fix 5)", () => {
    const stats = { address: ADA, firstSeenAt: "2026-12-11T07:46:02Z", receivedNonDustCount: 1, sentCount: 0, sentToDistinctCount: 0, onlyTinySends: false };
    expect(checkRecipientActivity(stats, Date.parse("2026-12-11T12:00:00Z")).status).toBe("warn");
    expect(checkRecipientActivity(stats, Date.parse("2026-12-12T07:46:03Z")).status).toBe("pass");
  });
});

describe("C5 value check", () => {
  it("shows the USD value", () => {
    const r = checkValue(250, 1, "USD", false);
    expect(r.status).toBe("pass");
    expect(r.valueUsd).toBe(250);
  });
  it("warns on a large first payment", () => {
    expect(checkValue(2000, 1, "USD", true).status).toBe("warn");
  });
  it("does not warn on a large payment to a trusted contact", () => {
    expect(checkValue(2000, 1, "USD", false).status).toBe("pass");
  });
});

describe("C6 token risk", () => {
  it("passes a clean token", () => {
    expect(checkTokenRisk(usdcInfo, "USDC").status).toBe("pass");
    expect(tokenRiskFlags(usdcInfo)).toEqual([]);
  });
  it("warns when mint authority is still set on a non-issuer token", () => {
    const other = { ...usdcInfo, mint: "OtherMint111111111111111111111111111111111", symbol: "OTH", mintAuthorityRevoked: false };
    expect(checkTokenRisk(other, "OTH").status).toBe("warn");
    expect(tokenRiskFlags(other)[0]).toContain("make more of it");
  });
  it("does not warn on mint/freeze for issuer stablecoins, and says why (fix 3)", () => {
    const usdc = { ...usdcInfo, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 41 };
    const r = checkTokenRisk(usdc, "USDC");
    expect(r.status).toBe("pass");
    expect(r.detail).toContain("Issuer-controlled, as expected for USDC: Circle can freeze and mint.");
    expect(tokenRiskFlags(usdc)).toEqual([]);

    const usdt = { ...usdcInfo, mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", symbol: "USDT", name: "Tether", mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 40 };
    expect(checkTokenRisk(usdt, "USDT").status).toBe("pass");
    expect(checkTokenRisk(usdt, "USDT").detail).toContain("Tether can freeze and mint");
  });
  it("still warns on holder concentration and low liquidity for issuer stablecoins", () => {
    // Real USDT top-10 holders are about 61%, so this check still warns;
    // fix 3 keeps liquidity and holder checks.
    const usdt = { ...usdcInfo, mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", symbol: "USDT", mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 61 };
    const r = checkTokenRisk(usdt, "USDT");
    expect(r.status).toBe("warn");
    expect(r.detail).toContain("61.0%");
    expect(r.detail).toContain("Issuer-controlled");
    expect(r.detail).not.toContain("make more of it");
    expect(tokenRiskFlags({ ...usdt, liquidityUsd: 500 })).toHaveLength(2);
  });
  it("warns on low liquidity and high holder concentration", () => {
    const r = checkTokenRisk({ ...usdcInfo, liquidityUsd: 500, top10HoldersPct: 80 }, "USDC");
    expect(r.status).toBe("warn");
    expect(r.detail).toContain("80.0%");
    expect(tokenRiskFlags({ ...usdcInfo, liquidityUsd: 500, top10HoldersPct: 80 })).toHaveLength(2);
  });
  it("returns no flags without token data", () => {
    expect(tokenRiskFlags(null)).toEqual([]);
  });
});

describe("verdict aggregation", () => {
  it("blocks on any fail, cautions on any warn, passes otherwise", () => {
    expect(verdictOf([{ id: "C1", status: "fail", title: "", detail: "", evidence: [], source: "solana" }])).toBe("block");
    expect(verdictOf([{ id: "C1", status: "warn", title: "", detail: "", evidence: [], source: "solana" }])).toBe("caution");
    expect(verdictOf([{ id: "C1", status: "pass", title: "", detail: "", evidence: [], source: "solana" }])).toBe("pass");
  });
});

describe("runChecks end to end", () => {
  it("blocks the spec demo case (C1 3+2 + C2 planted dust)", () => {
    const out = runChecks({
      recipient: LOOKALIKE_32, mint: usdcInfo.mint, amount: 10, currency: "USD",
      trusted,
      incoming: [{ from: LOOKALIKE_32, to: ME, symbol: "USDC", amount: 0.000001, amountUsd: 0.000001, timestamp: "2026-12-02T10:03:00Z" }],
      outgoingToTrusted: [{ from: ME, to: ADA, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z" }],
      tokenInfo: usdcInfo,
      recipientStats: { address: LOOKALIKE_32, receivedNonDustCount: 0, sentCount: 1, sentToDistinctCount: 1, onlyTinySends: true },
      canonical: SEED_CANONICAL, historyAvailable: true, now: Date.parse("2026-12-11T12:00:00Z"),
    });
    expect(out.verdict).toBe("block");
    expect(out.checks.find((c) => c.id === "C1")?.status).toBe("fail");
    expect(out.checks.find((c) => c.id === "C2")?.status).toBe("fail");
    expect(out.checks.find((c) => c.id === "C3")?.status).toBe("pass");
  });
  it("passes a payment to the trusted contact", () => {
    const out = runChecks({
      recipient: ADA, mint: usdcInfo.mint, amount: 250, currency: "USD",
      trusted, incoming: [],
      outgoingToTrusted: [{ from: ME, to: ADA, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z" }],
      tokenInfo: usdcInfo,
      recipientStats: { address: ADA, firstSeenAt: "2026-01-01T00:00:00Z", receivedNonDustCount: 12, sentCount: 5, sentToDistinctCount: 4, onlyTinySends: false },
      canonical: SEED_CANONICAL, historyAvailable: true, now: Date.parse("2026-12-11T12:00:00Z"),
    });
    expect(out.verdict).toBe("pass");
    expect(out.valueUsd).toBe(250);
  });
});

describe("scanWallet", () => {
  it("finds the lookalike sender, the trusted contact, and a fake USDC", () => {
    const result = scanWallet({
      owner: ME, windowDays: 90,
      incoming: [{ from: LOOKALIKE_44, to: ME, symbol: "USDC", amount: 0.0001, amountUsd: 0.0001, timestamp: "2026-12-02T10:03:00Z" }],
      outgoing: [{ from: ME, to: ADA, symbol: "USDC", amount: 10, amountUsd: 10, timestamp: "2026-12-02T10:00:00Z" }],
      heldTokens: [
        { mint: usdcInfo.mint, symbol: "USDC", name: "USD Coin", amount: 100 },
        { mint: "Fake1111111111111111111111111111111111111", symbol: "USDC", name: "USD Coin", amount: 5000 },
      ],
      tokenInfos: new Map([
        [usdcInfo.mint, usdcInfo],
        ["Fake1111111111111111111111111111111111111", { mint: "Fake1111111111111111111111111111111111111", name: "USD Coin", symbol: "USDC", priceUsd: null, liquidityUsd: 0 }],
      ]),
      canonical: SEED_CANONICAL, historyAvailable: true,
    });
    expect(result.lookalikes).toHaveLength(1);
    expect(result.lookalikes[0].pretendsToBe.address).toBe(ADA);
    expect(result.trustedContacts).toHaveLength(1);
    expect(result.fakeTokens).toHaveLength(1);
    expect(result.fakeTokens[0].showsAs).toBe("USDC");
  });
  it("carries C6 risk flags on a fake token when CoinGecko data exists", () => {
    const result = scanWallet({
      owner: ME, windowDays: 90,
      incoming: [], outgoing: [],
      heldTokens: [
        { mint: "Fake1111111111111111111111111111111111111", symbol: "USDC", name: "USD Coin", amount: 5000 },
      ],
      tokenInfos: new Map([
        ["Fake1111111111111111111111111111111111111", { mint: "Fake1111111111111111111111111111111111111", name: "USD Coin", symbol: "USDC", priceUsd: null, liquidityUsd: 100, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 90 }],
      ]),
      canonical: SEED_CANONICAL, historyAvailable: true,
    });
    expect(result.fakeTokens).toHaveLength(1);
    expect(result.fakeTokens[0].riskFlags?.length).toBeGreaterThan(0);
    expect(result.fakeTokens[0].riskFlags?.join(" ")).toContain("make more of it");
  });
  it("returns an empty scan when nothing suspicious is found", () => {
    const result = scanWallet({
      owner: ME, windowDays: 90, incoming: [], outgoing: [],
      heldTokens: [{ mint: usdcInfo.mint, symbol: "USDC", name: "USD Coin", amount: 10 }],
      tokenInfos: new Map([[usdcInfo.mint, usdcInfo]]),
      canonical: SEED_CANONICAL, historyAvailable: true,
    });
    expect(result.lookalikes).toHaveLength(0);
    expect(result.fakeTokens).toHaveLength(0);
  });
  it("returns held-token balances priced from CoinGecko data, unpriced as null", () => {
    const result = scanWallet({
      owner: ME, windowDays: 90, incoming: [], outgoing: [],
      heldTokens: [
        { mint: usdcInfo.mint, symbol: "USDC", name: "USD Coin", amount: 0.03 },
        { mint: usdcInfo.mint, symbol: "USDC", name: "USD Coin", amount: 0.02 },
        { mint: "Fake1111111111111111111111111111111111111", symbol: "USDC", name: "USD Coin", amount: 5000 },
        { mint: "Zero1111111111111111111111111111111111111", symbol: "ZERO", amount: 0 },
      ],
      tokenInfos: new Map([
        [usdcInfo.mint, usdcInfo],
        ["Fake1111111111111111111111111111111111111", { mint: "Fake1111111111111111111111111111111111111", name: "USD Coin", symbol: "USDC", priceUsd: null, liquidityUsd: 0 }],
      ]),
      canonical: SEED_CANONICAL, historyAvailable: true,
    });
    expect(result.heldTokens).toHaveLength(2);
    const usdc = result.heldTokens.find((t) => t.mint === usdcInfo.mint);
    expect(usdc?.amount).toBeCloseTo(0.05);
    expect(usdc?.priceUsd).toBe(usdcInfo.priceUsd);
    expect(usdc?.valueUsd).toBeCloseTo(0.05 * (usdcInfo.priceUsd ?? 0));
    expect(usdc?.coingeckoCoinId).toBe(usdcInfo.coingeckoCoinId);
    const fake = result.heldTokens.find((t) => t.mint.startsWith("Fake"));
    expect(fake?.amount).toBe(5000);
    expect(fake?.priceUsd).toBeNull();
    expect(fake?.valueUsd).toBeNull();
    // Priced tokens sort before unpriced ones.
    expect(result.heldTokens[0].mint).toBe(usdcInfo.mint);
  });
  it("never flags native SOL, shown via the wrapped-SOL mint, as a fake token", () => {
    const solMint = "So11111111111111111111111111111111111111112";
    const result = scanWallet({
      owner: ME, windowDays: 90, incoming: [], outgoing: [],
      heldTokens: [{ mint: solMint, symbol: "SOL", name: "Solana", amount: 0.00848105 }],
      tokenInfos: new Map([[solMint, { mint: solMint, name: "Solana", symbol: "SOL", coingeckoCoinId: "wrapped-solana", priceUsd: 57.44, liquidityUsd: 1000 }]]),
      canonical: SEED_CANONICAL, historyAvailable: true,
    });
    expect(result.fakeTokens).toHaveLength(0);
    expect(result.heldTokens[0].symbol).toBe("SOL");
    expect(result.heldTokens[0].valueUsd).toBeCloseTo(0.00848105 * 57.44);
  });
});
