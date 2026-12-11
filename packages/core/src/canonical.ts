import { foldName } from "./address.js";

export interface CanonicalCoin {
  id: string;
  symbol: string;
  name: string;
  solanaMint: string;
}

/**
 * Seed list of well-known Solana mints. This is a fallback only: at runtime the
 * API builds the authoritative map from CoinGecko `/coins/list?include_platform=true`
 * and the token's own `/coins/solana/contract/{mint}` lookup. If CoinGecko says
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

/** True when the symbol/name matches a known coin but the mint is not its canonical mint. */
export function isImpostorMint(coins: CanonicalCoin[], symbol: string, name: string | undefined, mint: string): CanonicalCoin | undefined {
  const bySymbol = findCanonicalBySymbol(buildCanonicalMap(coins), symbol);
  const byName = name ? coins.filter((c) => foldName(c.name) === foldName(name)) : [];
  const match = bySymbol[0] ?? byName[0];
  if (!match) return undefined;
  return match.solanaMint === mint ? undefined : match;
}
