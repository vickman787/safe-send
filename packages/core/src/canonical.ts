import { foldName } from "./address.js";

export interface CanonicalCoin {
  id: string;
  symbol: string;
  name: string;
  solanaMint: string;
}

/**
 * Curated well-known Solana mints, in preferred-id order. At runtime the API
 * builds the authoritative list from CoinGecko
 * `/coins/list?include_platform=true` and the token's own
 * `/coins/solana/contract/{mint}` lookup; this seed list is the fallback and
 * the preferred-id list used to name the "real" mint when several listed
 * coins share one symbol (bridged/wrapped variants). If CoinGecko says
 * otherwise, CoinGecko wins.
 */
export const SEED_CANONICAL: CanonicalCoin[] = [
  { id: "usd-coin", symbol: "USDC", name: "USD Coin", solanaMint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { id: "tether", symbol: "USDT", name: "Tether", solanaMint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB" },
  { id: "solana", symbol: "SOL", name: "Solana", solanaMint: "So11111111111111111111111111111111111111112" },
  { id: "jupiter", symbol: "JUP", name: "Jupiter", solanaMint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { id: "raydium", symbol: "RAY", name: "Raydium", solanaMint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R" },
  { id: "bonk", symbol: "BONK", name: "Bonk", solanaMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
];

/**
 * CoinGecko ids preferred when several listed coins share a symbol or name.
 * SEED_CANONICAL ids come first; aliases follow for ids CoinGecko has used
 * for the same project.
 */
export const PREFERRED_COIN_IDS: string[] = [
  ...SEED_CANONICAL.map((c) => c.id),
  "jupiter-exchange-solana",
  "wrapped-solana",
];

export function buildCanonicalMap(coins: CanonicalCoin[]): Map<string, CanonicalCoin[]> {
  const map = new Map<string, CanonicalCoin[]>();
  for (const coin of coins) {
    const key = foldName(coin.symbol);
    const list = map.get(key) ?? [];
    list.push(coin);
    map.set(key, list);
  }
  return map;
}

export function findCanonicalBySymbol(map: Map<string, CanonicalCoin[]>, symbol: string): CanonicalCoin[] {
  return map.get(foldName(symbol)) ?? [];
}

export function findCanonicalByMint(coins: CanonicalCoin[], mint: string): CanonicalCoin | undefined {
  return coins.find((c) => c.solanaMint === mint);
}

/**
 * The preferred listed coin for a symbol/name, when the mint is an impostor.
 *
 * Many listed coins share one symbol (bridged/wrapped USDC and USDT variants
 * all appear in CoinGecko's list), so list order must never decide: if ANY
 * candidate with that symbol or name carries this mint, the token is listed
 * and is not an impostor. When no candidate carries the mint, the "real"
 * mint reported is the preferred curated candidate; with no preferred
 * candidate, skip the impostor claim rather than guess which of several
 * same-symbol coins the token is pretending to be.
 */
export function isImpostorMint(coins: CanonicalCoin[], symbol: string, name: string | undefined, mint: string): CanonicalCoin | undefined {
  const bySymbol = findCanonicalBySymbol(buildCanonicalMap(coins), symbol);
  const byName = name ? coins.filter((c) => foldName(c.name) === foldName(name)) : [];
  const candidates = [...bySymbol, ...byName.filter((c) => !bySymbol.includes(c))];
  if (candidates.length === 0) return undefined;
  if (candidates.some((c) => c.solanaMint === mint)) return undefined;
  for (const id of PREFERRED_COIN_IDS) {
    const preferred = candidates.find((c) => c.id === id);
    if (preferred) return preferred;
  }
  return undefined;
}
