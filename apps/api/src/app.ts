import { Hono } from "hono";
import type { Context, Next } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import {
  isValidAddress, runChecks, scanWallet, SEED_CANONICAL, checkToken, checkTokenRisk,
} from "@safe-send/core";
import type { TokenInfoInput, Transfer, TrustedContact } from "@safe-send/core";
import { CoinGeckoClient, CoinGeckoError } from "./coingecko.js";
import { SolanaRpc, SOL_MINT, readHistory, readRecipientStats } from "./solana.js";
import { LruCache } from "./cache.js";
import { demoCheck, demoScan } from "./demo.js";

export interface AppEnv {
  coingeckoApiKey?: string;
  solanaRpcUrl: string;
  allowedOrigin?: string;
}

const checkSchema = z.object({
  owner: z.string().optional(),
  recipient: z.string().min(32).max(44),
  mint: z.string().min(32).max(44),
  amount: z.number().positive().max(1_000_000_000),
  currency: z.enum(["USD", "EUR", "GBP", "NGN"]).default("USD"),
  demo: z.boolean().optional(),
});

const scanSchema = z.object({
  address: z.string().min(32).max(44),
  demo: z.boolean().optional(),
});

const tokenSchema = z.object({
  mint: z.string().min(32).max(44),
  demo: z.string().optional(),
});

/** Simple per-IP rate limit: 60 requests per minute. */
function rateLimit(max = 60, windowMs = 60_000) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return async (c: Context, next: Next) => {
    const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? c.req.header("cf-connecting-ip") ?? "unknown";
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
    } else if (entry.count >= max) {
      return c.json({ error: "Too many requests. Try again in a moment." }, 429);
    } else {
      entry.count += 1;
    }
    await next();
  };
}

export function createApp(env: AppEnv): Hono {
  const app = new Hono();
  app.use("*", cors({ origin: env.allowedOrigin ?? "*", allowMethods: ["GET", "POST", "OPTIONS"] }));
  app.use("/api/*", rateLimit());

  const cache = new LruCache<unknown>(500);
  let canonicalCache: { at: number; coins: typeof SEED_CANONICAL } | null = null;

  const cg = () => (env.coingeckoApiKey ? new CoinGeckoClient(env.coingeckoApiKey) : null);
  const rpc = () => new SolanaRpc(env.solanaRpcUrl);

  async function canonicalCoins() {
    const client = cg();
    if (!client) return SEED_CANONICAL;
    if (canonicalCache && Date.now() - canonicalCache.at < 24 * 3600 * 1000) return canonicalCache.coins;
    try {
      const coins = await client.coinsList();
      canonicalCache = { at: Date.now(), coins: coins.length > 0 ? coins : SEED_CANONICAL };
    } catch {
      canonicalCache = { at: Date.now(), coins: SEED_CANONICAL };
    }
    return canonicalCache.coins;
  }

  async function tokenInfoFor(mint: string): Promise<{ info: TokenInfoInput | null; priceUsd: number | null; liquidityUsd: number | null; coinId: string | null }> {
    const client = cg();
    if (!client) return { info: null, priceUsd: null, liquidityUsd: null, coinId: null };
    const [info, data, coin, prices] = await Promise.all([
      client.tokenInfo(mint).catch(() => null),
      client.tokenData(mint).catch(() => null),
      client.coinByContract(mint).catch(() => null),
      client.tokenPrices([mint]).catch(() => ({} as Record<string, { usd: number }>)),
    ]);
    const priceUsd = data?.priceUsd ?? prices[mint]?.usd ?? null;
    const poolLiquidity = data?.topPools?.reduce((s, p) => s + (p.reserveUsd ?? 0), 0) ?? 0;
    const liquidityUsd = poolLiquidity > 0 ? poolLiquidity : (data?.totalReserveUsd ?? null);
    const tokenInfo: TokenInfoInput | null = info
      ? {
          mint,
          name: info.name, symbol: info.symbol,
          coingeckoCoinId: info.coingeckoCoinId ?? coin?.id ?? null,
          priceUsd, liquidityUsd,
          mintAuthorityRevoked: info.mintAuthority === "no" ? true : info.mintAuthority ? false : null,
          freezeAuthorityRevoked: info.freezeAuthority === "no" ? true : info.freezeAuthority ? false : null,
          top10HoldersPct: info.top10HoldersPct, gtScore: info.gtScore,
        }
      : coin
        ? { mint, name: coin.name, symbol: coin.symbol, coingeckoCoinId: coin.id, priceUsd, liquidityUsd }
        : null;
    return { info: tokenInfo, priceUsd, liquidityUsd, coinId: tokenInfo?.coingeckoCoinId ?? null };
  }

  app.get("/api/health", (c) => c.json({ ok: true, coingecko: Boolean(env.coingeckoApiKey), demo: !env.coingeckoApiKey }));

  app.post("/api/check", async (c) => {
    const parsed = checkSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Invalid input.", details: parsed.error.issues.map((i) => i.message) }, 400);
    const body = parsed.data;
    if (!isValidAddress(body.recipient)) return c.json({ error: "That does not look like a Solana address." }, 400);
    if (!isValidAddress(body.mint)) return c.json({ error: "That does not look like a token address." }, 400);
    if (body.owner && !isValidAddress(body.owner)) return c.json({ error: "That does not look like a wallet address." }, 400);
    if (body.demo) return c.json(demoCheck());
    const client = cg();
    if (!client) return c.json({ error: "CoinGecko API key is not configured. Set COINGECKO_API_KEY on the server, or try the demo." }, 503);
    const cacheKey = `check:${JSON.stringify(body)}`;
    const cached = cache.get(cacheKey);
    if (cached) return c.json(cached);
    try {
      const [canonical, token] = await Promise.all([canonicalCoins(), tokenInfoFor(body.mint)]);
      const priceByMint = new Map<string, number>();
      if (token.priceUsd !== null) priceByMint.set(body.mint, token.priceUsd);
      let history: { incoming: Transfer[]; outgoing: Transfer[]; trusted: TrustedContact[]; historyAvailable: boolean; note?: string } =
        { incoming: [], outgoing: [], trusted: [], historyAvailable: false, note: "No wallet connected." };
      if (body.owner) {
        history = await readHistory(rpc(), body.owner, (mint) => priceByMint.get(mint));
      }
      const recipientStats = await readRecipientStats(rpc(), body.recipient);
      const out = runChecks({
        recipient: body.recipient, mint: body.mint, amount: body.amount, currency: body.currency,
        trusted: history.trusted, incoming: history.incoming, outgoingToTrusted: history.outgoing,
        tokenInfo: token.info, recipientStats, canonical, historyAvailable: history.historyAvailable,
        now: Date.now(),
      });
      const result = {
        ...out, demo: false,
        token: { mint: body.mint, symbol: token.info?.symbol ?? null, name: token.info?.name ?? null, priceUsd: token.priceUsd, liquidityUsd: token.liquidityUsd, coingeckoCoinId: token.coinId },
        historyNote: history.note,
      };
      cache.set(cacheKey, result, 60_000);
      return c.json(result);
    } catch (e) {
      if (e instanceof CoinGeckoError) return c.json({ error: e.message }, e.status === 429 ? 429 : 502);
      return c.json({ error: "Something went wrong. Try again in a moment." }, 500);
    }
  });

  app.post("/api/scan", async (c) => {
    const parsed = scanSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Invalid input.", details: parsed.error.issues.map((i) => i.message) }, 400);
    const body = parsed.data;
    if (!isValidAddress(body.address)) return c.json({ error: "That does not look like a Solana address." }, 400);
    if (body.demo) return c.json(demoScan());
    const client = cg();
    if (!client) return c.json({ error: "CoinGecko API key is not configured. Set COINGECKO_API_KEY on the server, or try the demo." }, 503);
    const cacheKey = `scan:${body.address}`;
    const cached = cache.get(cacheKey);
    if (cached) return c.json(cached);
    try {
      const canonical = await canonicalCoins();
      const [accounts, solBalance] = await Promise.all([
        rpc().getTokenAccounts(body.address).catch(() => []),
        rpc().getSolBalance(body.address).catch(() => null),
      ]);
      const held = accounts.slice(0, 20);
      const tokenInfos = new Map<string, TokenInfoInput>();
      await Promise.all(held.map(async (h) => {
        const t = await tokenInfoFor(h.mint);
        if (t.info) tokenInfos.set(h.mint, t.info);
      }));
      // Native SOL is a balance too, priced through CoinGecko's wrapped-SOL
      // mint data. If either lookup fails, SOL still shows, unpriced.
      const heldForScan = held.map((h) => ({ mint: h.mint, symbol: tokenInfos.get(h.mint)?.symbol ?? "???", name: tokenInfos.get(h.mint)?.name, amount: h.amount }));
      if (solBalance !== null && solBalance > 0) {
        const sol = await tokenInfoFor(SOL_MINT).catch(() => null);
        if (sol?.info) tokenInfos.set(SOL_MINT, { ...sol.info, symbol: "SOL", name: "Solana" });
        heldForScan.unshift({ mint: SOL_MINT, symbol: "SOL", name: "Solana", amount: solBalance });
      }
      // Price history transfers with the held-token prices, so dust
      // (amountUsd < $0.01) is recognised and dust recipients are not
      // counted as trusted contacts.
      const history = await readHistory(rpc(), body.address, (mint) => tokenInfos.get(mint)?.priceUsd ?? undefined);
      const result = {
        ...scanWallet({
          owner: body.address, windowDays: 90,
          incoming: history.incoming, outgoing: history.outgoing,
          heldTokens: heldForScan,
          tokenInfos, canonical,
          historyAvailable: history.historyAvailable, historyNote: history.note,
        }),
        demo: false,
      };
      // Balances are in the scan now, so keep the cache short.
      cache.set(cacheKey, result, 60_000);
      return c.json(result);
    } catch (e) {
      if (e instanceof CoinGeckoError) return c.json({ error: e.message }, e.status === 429 ? 429 : 502);
      return c.json({ error: "Something went wrong. Try again in a moment." }, 500);
    }
  });

  app.get("/api/token", async (c) => {
    const parsed = tokenSchema.safeParse({ mint: c.req.query("mint"), demo: c.req.query("demo") });
    if (!parsed.success) return c.json({ error: "Invalid input. Pass ?mint=<token address>." }, 400);
    if (parsed.data.demo === "true") {
      return c.json({ mint: parsed.data.mint, demo: true, note: "Demo mode: no live token data." });
    }
    if (!isValidAddress(parsed.data.mint)) return c.json({ error: "That does not look like a token address." }, 400);
    const client = cg();
    if (!client) return c.json({ error: "CoinGecko API key is not configured. Set COINGECKO_API_KEY on the server, or try the demo." }, 503);
    const cacheKey = `token:${parsed.data.mint}`;
    const cached = cache.get(cacheKey);
    if (cached) return c.json(cached);
    try {
      const [canonical, token] = await Promise.all([canonicalCoins(), tokenInfoFor(parsed.data.mint)]);
      const c3 = checkToken(parsed.data.mint, token.info, canonical);
      const c6 = checkTokenRisk(token.info, token.info?.symbol ?? "token");
      const result = {
        mint: parsed.data.mint, demo: false,
        symbol: token.info?.symbol ?? null, name: token.info?.name ?? null,
        priceUsd: token.priceUsd, liquidityUsd: token.liquidityUsd, coingeckoCoinId: token.coinId,
        mintAuthorityRevoked: token.info?.mintAuthorityRevoked ?? null,
        freezeAuthorityRevoked: token.info?.freezeAuthorityRevoked ?? null,
        top10HoldersPct: token.info?.top10HoldersPct ?? null,
        checks: [c3, c6],
      };
      cache.set(cacheKey, result, 60_000);
      return c.json(result);
    } catch (e) {
      if (e instanceof CoinGeckoError) return c.json({ error: e.message }, e.status === 429 ? 429 : 502);
      return c.json({ error: "Something went wrong. Try again in a moment." }, 500);
    }
  });

  app.notFound((c) => c.json({ error: "Not found." }, 404));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "Something went wrong. Try again in a moment." }, 500);
  });
  return app;
}
