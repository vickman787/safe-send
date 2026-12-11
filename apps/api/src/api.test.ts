import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";

const app = createApp({ solanaRpcUrl: "https://api.mainnet-beta.solana.com" }); // no key: live calls 503, demo works

describe("GET /api/health", () => {
  it("returns ok and reports no key configured", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean; coingecko: boolean; demo: boolean };
    expect(body.ok).toBe(true);
    expect(body.coingecko).toBe(false);
    expect(body.demo).toBe(true);
  });
});

describe("POST /api/check", () => {
  it("rejects an invalid recipient address", async () => {
    const res = await app.request("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recipient: "not-an-address", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount: 10 }),
    });
    expect(res.status).toBe(400);
  });
  it("rejects a zero amount", async () => {
    const res = await app.request("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recipient: "AdaS7QmK9p2XvRt4wYz8BnC3dF6gHjL5sAxK9p", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount: 0 }),
    });
    expect(res.status).toBe(400);
  });
  it("returns the labelled demo block for the fixture lookalike", async () => {
    const res = await app.request("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recipient: "Ada5PmQ8r2TzYw1xCv4BnM7kF3gHjL9sD6v9p", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount: 10, demo: true }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as { verdict: string; demo: boolean; checks: { id: string; status: string }[] };
    expect(body.demo).toBe(true);
    expect(body.verdict).toBe("block");
    expect(body.checks.find((c) => c.id === "C1")?.status).toBe("fail");
    expect(body.checks.find((c) => c.id === "C2")?.status).toBe("fail");
  });
  it("returns 503 for a live check without a key", async () => {
    const res = await app.request("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recipient: "AdaS7QmK9p2XvRt4wYz8BnC3dF6gHjL5sAxK9p", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amount: 10 }),
    });
    expect(res.status).toBe(503);
  });
});

describe("POST /api/scan", () => {
  it("rejects an invalid address", async () => {
    const res = await app.request("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "nope" }),
    });
    expect(res.status).toBe(400);
  });
  it("returns the labelled demo scan with one lookalike and one fake token", async () => {
    const res = await app.request("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "MeM7QkR2tYx9wZs4BnC8dF5gHjL3vA6pQ2wE", demo: true }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as {
      demo: boolean; lookalikes: unknown[]; fakeTokens: unknown[]; trustedContacts: unknown[];
      heldTokens: { mint: string; symbol: string | null; amount: number; priceUsd: number | null; valueUsd: number | null; coingeckoCoinId: string | null }[];
    };
    expect(body.demo).toBe(true);
    expect(body.lookalikes).toHaveLength(1);
    expect(body.fakeTokens).toHaveLength(1);
    expect(body.trustedContacts).toHaveLength(1);
    expect(body.heldTokens).toHaveLength(2);
    const usdc = body.heldTokens.find((t) => t.symbol === "USDC" && t.valueUsd !== null);
    expect(usdc?.amount).toBe(100);
    expect(usdc?.valueUsd).toBe(100);
    const fake = body.heldTokens.find((t) => t.valueUsd === null);
    expect(fake?.amount).toBe(5000);
    expect(fake?.priceUsd).toBeNull();
  });
});

describe("GET /api/token", () => {
  it("requires a mint query param", async () => {
    const res = await app.request("/api/token");
    expect(res.status).toBe(400);
  });
  it("returns 503 for a live token lookup without a key", async () => {
    const res = await app.request("/api/token?mint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
    expect(res.status).toBe(503);
  });
});

describe("unknown routes", () => {
  it("returns 404 JSON", async () => {
    const res = await app.request("/api/nope");
    expect(res.status).toBe(404);
  });
});

describe("POST /api/check with duplicate CoinGecko symbols (fix 1)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not block real USDC when a bridged USDC is listed first", async () => {
    const REAL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    vi.stubGlobal("fetch", vi.fn(async (input: unknown, init?: { body?: string }) => {
      const url = String(input);
      if (url.includes("/coins/list")) {
        return json([
          { id: "bridged-usdc-example", symbol: "usdc", name: "Bridged USD Coin", platforms: { solana: "F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1" } },
          { id: "usd-coin", symbol: "usdc", name: "USD Coin", platforms: { solana: REAL_USDC } },
        ]);
      }
      if (url.includes(`/onchain/networks/solana/tokens/${REAL_USDC}/info`)) {
        return json({ data: { attributes: { name: "USD Coin", symbol: "USDC", decimals: 6, coingecko_coin_id: "usd-coin", gt_score: 90, holders: { count: 1000, distribution_percentage: { top_10: "41.0" } }, mint_authority: "SomeAuthority111111111111111111111111111111", freeze_authority: "SomeAuthority111111111111111111111111111111" } } });
      }
      if (url.includes(`/onchain/networks/solana/tokens/${REAL_USDC}/pools`)) {
        return json({ data: [{ id: "pool1", attributes: { reserve_in_usd: "500000000" } }] });
      }
      if (url.includes(`/onchain/networks/solana/tokens/${REAL_USDC}`)) {
        return json({ data: { attributes: { price_usd: "1.00", total_reserve_in_usd: "500000000" } } });
      }
      if (url.includes(`/coins/solana/contract/${REAL_USDC}`)) {
        return json({ id: "usd-coin", symbol: "usdc", name: "USD Coin" });
      }
      if (url.includes("/onchain/simple/networks/solana/token_price/")) {
        return json({ [REAL_USDC]: { usd: 1 } });
      }
      // Solana RPC: no signatures, so recipient stats are empty and honest.
      const method = init?.body ? (JSON.parse(init.body) as { method?: string }).method : undefined;
      if (method === "getSignaturesForAddress") return json({ jsonrpc: "2.0", id: 1, result: [] });
      return json({ jsonrpc: "2.0", id: 1, result: { value: [] } });
    }));

    const liveApp = createApp({ coingeckoApiKey: "test-key", solanaRpcUrl: "https://rpc.example.invalid" });
    const res = await liveApp.request("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recipient: "3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf", mint: REAL_USDC, amount: 1 }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as { verdict: string; checks: { id: string; status: string; detail: string }[] };
    expect(body.verdict).not.toBe("block");
    const c3 = body.checks.find((c) => c.id === "C3");
    expect(c3?.status).toBe("pass");
    expect(c3?.detail).not.toContain("F3Ufck");
  });
});
