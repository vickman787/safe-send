export interface ApiCheck {
  id: string;
  status: "pass" | "warn" | "fail";
  title: string;
  detail: string;
  evidence: string[];
  source: "coingecko" | "solana";
}

export interface CheckResponse {
  verdict: "pass" | "caution" | "block";
  checks: ApiCheck[];
  valueUsd?: number;
  demo: boolean;
  token?: { mint: string; symbol: string | null; name: string | null; priceUsd: number | null; liquidityUsd: number | null; coingeckoCoinId: string | null };
  lookalike?: { trusted: { address: string; name?: string; lastPaidAt?: string }; prefixLen: number; suffixLen: number; rule: string };
  trustedMatch?: { address: string; name?: string; lastPaidAt?: string };
  historyNote?: string;
}

export interface ScanResponse {
  address: string;
  windowDays: number;
  demo: boolean;
  lookalikes: { address: string; pretendsToBe: { address: string; name?: string }; prefixLen: number; suffixLen: number; appearedAt?: string; dustAmount?: number; dustSymbol?: string; dustUsd?: number }[];
  fakeTokens: { mint: string; showsAs: string; symbol: string; name?: string; reason: string; riskFlags?: string[] }[];
  heldTokens?: { mint: string; symbol: string | null; name?: string; amount: number; priceUsd: number | null; valueUsd: number | null; coingeckoCoinId: string | null }[];
  trustedContacts: { address: string; name?: string; lastPaidAt?: string }[];
  historyAvailable: boolean;
  historyNote?: string;
}

export interface TokenResponse {
  mint: string;
  demo: boolean;
  symbol: string | null;
  name: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  coingeckoCoinId: string | null;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  top10HoldersPct: number | null;
  checks: ApiCheck[];
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data;
}

export async function runCheck(input: { owner?: string; recipient: string; mint: string; amount: number; currency: string; demo?: boolean }): Promise<CheckResponse> {
  return postJson<CheckResponse>("/api/check", input);
}

export async function runScan(input: { address: string; demo?: boolean }): Promise<ScanResponse> {
  return postJson<ScanResponse>("/api/scan", input);
}

export async function lookupToken(mint: string): Promise<TokenResponse> {
  const res = await fetch(`/api/token?mint=${encodeURIComponent(mint)}`);
  const data = (await res.json()) as TokenResponse & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data;
}

export async function getHealth(): Promise<{ ok: boolean; coingecko: boolean; demo: boolean }> {
  const res = await fetch("/api/health");
  return (await res.json()) as { ok: boolean; coingecko: boolean; demo: boolean };
}

export const KNOWN_TOKENS = [
  { symbol: "USDC", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { symbol: "USDT", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB" },
  { symbol: "SOL", mint: "So11111111111111111111111111111111111111112" },
];

export function shortAddress(address: string): string {
  return address.length <= 9 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function formatUsd(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
