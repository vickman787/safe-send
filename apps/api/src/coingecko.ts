import type { CanonicalCoin } from "@safe-send/core";

export const CG_BASE = "https://pro-api.coingecko.com/api/v3";

export class CoinGeckoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

export interface CgTokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  coingeckoCoinId: string | null;
  gtScore: number | null;
  gtVerified: boolean;
  holdersCount: number | null;
  top10HoldersPct: number | null;
  mintAuthority: string | null; // "no" or an address
  freezeAuthority: string | null;
  isHoneypot: string | null;
}

export interface CgTokenData {
  priceUsd: number | null;
  totalReserveUsd: number | null;
  topPools: { address: string; reserveUsd: number | null }[];
}

/** CoinGecko Pro client. Key stays server-side; every method throws CoinGeckoError on failure. */
export class CoinGeckoClient {
  constructor(private apiKey: string) {}

  private async get<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(CG_BASE + path);
    if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url.toString(), { headers: { "x-cg-pro-api-key": this.apiKey, accept: "application/json" } });
    if (res.status === 404) throw new CoinGeckoError(404, `CoinGecko: not found (${path})`);
    if (res.status === 401 || res.status === 403) throw new CoinGeckoError(res.status, "CoinGecko: key rejected (401/403). Check COINGECKO_API_KEY.");
    if (res.status === 429) throw new CoinGeckoError(429, "CoinGecko: rate limited. Try again in a moment.");
    if (!res.ok) throw new CoinGeckoError(res.status, `CoinGecko: ${res.status} on ${path}`);
    return (await res.json()) as T;
  }

  async ping(): Promise<boolean> {
    try {
      const r = await this.get<{ gecko_says: string }>("/ping");
      return typeof r.gecko_says === "string";
    } catch {
      return false;
    }
  }

  /** Full coin list with Solana mints. Cached by the caller for 24h. */
  async coinsList(): Promise<CanonicalCoin[]> {
    const list = await this.get<{ id: string; symbol: string; name: string; platforms?: Record<string, string> }[]>("/coins/list", { include_platform: "true" });
    const out: CanonicalCoin[] = [];
    for (const c of list) {
      const mint = c.platforms?.solana;
      if (mint) out.push({ id: c.id, symbol: c.symbol.toUpperCase(), name: c.name, solanaMint: mint });
    }
    return out;
  }

  /** GET /coins/solana/contract/{mint} — 404 means the mint is not a listed coin. */
  async coinByContract(mint: string): Promise<{ id: string; symbol: string; name: string } | null> {
    try {
      const r = await this.get<{ id: string; symbol: string; name: string }>(`/coins/solana/contract/${mint}`);
      return { id: r.id, symbol: r.symbol.toUpperCase(), name: r.name };
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status === 404) return null;
      throw e;
    }
  }

  /** Onchain simple price for one or more mints. Returns { mint: { usd, usd_24h_change, ... } }. */
  async tokenPrices(mints: string[]): Promise<Record<string, { usd: number; usd_24h_change?: number }>> {
    if (mints.length === 0) return {};
    const r = await this.get<Record<string, { usd: number; usd_24h_change?: number }>>(
      `/onchain/simple/networks/solana/token_price/${mints.join(",")}`,
      { include_24hr_change: "true" },
    );
    return r;
  }

  /** Simple price in several fiat currencies, e.g. vs_currencies=usd,eur,gbp,ngn. */
  async tokenPriceFiat(mint: string, vs: string[]): Promise<Record<string, number> | null> {
    const r = await this.get<Record<string, Record<string, number>>>("/simple/token_price/solana", {
      contract_addresses: mint,
      vs_currencies: vs.join(","),
    });
    return r[mint.toLowerCase()] ?? r[mint] ?? null;
  }

  /** Token info: name, symbol, GT score, mint/freeze authority, holder distribution. */
  async tokenInfo(mint: string): Promise<CgTokenInfo | null> {
    try {
      const r = await this.get<{ data?: { attributes?: Record<string, unknown> } }>(`/onchain/networks/solana/tokens/${mint}/info`);
      const a = r.data?.attributes;
      if (!a) return null;
      const holders = (a.holders ?? {}) as { count?: number; distribution_percentage?: { top_10?: string } };
      return {
        name: String(a.name ?? ""),
        symbol: String(a.symbol ?? "").toUpperCase(),
        decimals: Number(a.decimals ?? 0),
        coingeckoCoinId: (a.coingecko_coin_id as string | null) ?? null,
        gtScore: (a.gt_score as number | null) ?? null,
        gtVerified: Boolean(a.gt_verified),
        holdersCount: holders.count ?? null,
        top10HoldersPct: holders.distribution_percentage?.top_10 ? Number(holders.distribution_percentage.top_10) : null,
        mintAuthority: (a.mint_authority as string | null) ?? null,
        freezeAuthority: (a.freeze_authority as string | null) ?? null,
        isHoneypot: (a.is_honeypot as string | null) ?? null,
      };
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status === 404) return null;
      throw e;
    }
  }

  /** Token data + top pools (for liquidity: sum reserve_in_usd across top pools). */
  async tokenData(mint: string): Promise<CgTokenData | null> {
    try {
      const r = await this.get<{ data?: { attributes?: Record<string, unknown> } }>(`/onchain/networks/solana/tokens/${mint}`);
      const a = r.data?.attributes;
      if (!a) return null;
      const pools = await this.tokenPools(mint);
      return {
        priceUsd: a.price_usd ? Number(a.price_usd) : null,
        totalReserveUsd: a.total_reserve_in_usd ? Number(a.total_reserve_in_usd) : null,
        topPools: pools,
      };
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status === 404) return null;
      throw e;
    }
  }

  async tokenPools(mint: string): Promise<{ address: string; reserveUsd: number | null }[]> {
    try {
      const r = await this.get<{ data?: { id: string; attributes?: { reserve_in_usd?: string } }[] }>(`/onchain/networks/solana/tokens/${mint}/pools`);
      return (r.data ?? []).map((p) => ({ address: p.id, reserveUsd: p.attributes?.reserve_in_usd ? Number(p.attributes.reserve_in_usd) : null }));
    } catch (e) {
      if (e instanceof CoinGeckoError && e.status === 404) return [];
      throw e;
    }
  }

  /** Top holders — Analyst+ only. Returns null when the plan does not allow it. */
  async topHolders(mint: string): Promise<{ address: string; percent: number }[] | null> {
    try {
      const r = await this.get<{ data?: { attributes?: { top_holders?: { address: string; percent?: number }[] } } }>(`/onchain/networks/solana/tokens/${mint}/top_holders`);
      const list = r.data?.attributes?.top_holders ?? [];
      return list.map((h) => ({ address: h.address, percent: h.percent ?? 0 }));
    } catch (e) {
      if (e instanceof CoinGeckoError && (e.status === 401 || e.status === 403 || e.status === 404)) return null;
      throw e;
    }
  }
}
