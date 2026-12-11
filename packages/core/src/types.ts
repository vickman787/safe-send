export type CheckStatus = "pass" | "warn" | "fail";
export type CheckSource = "coingecko" | "solana";

export interface CheckResult {
  id: string;
  status: CheckStatus;
  title: string;
  detail: string;
  evidence: string[];
  source: CheckSource;
}

export type Verdict = "pass" | "caution" | "block";

export interface TrustedContact {
  address: string;
  name?: string;
  lastPaidAt?: string; // ISO date
  lastPaidAmount?: number; // token amount
  lastPaidSymbol?: string;
  lastPaidUsd?: number;
  source: "history" | "saved";
}

export interface Transfer {
  from: string;
  to: string;
  mint?: string;
  symbol?: string;
  amount: number; // token amount
  amountUsd?: number;
  timestamp: string; // ISO date
  signature?: string;
}

export interface RecipientStats {
  address: string;
  firstSeenAt?: string; // ISO date
  receivedNonDustCount: number;
  sentCount: number;
  sentToDistinctCount: number;
  onlyTinySends: boolean;
}

export interface TokenInfoInput {
  mint: string;
  name?: string;
  symbol?: string;
  coingeckoCoinId?: string | null;
  priceUsd?: number | null;
  liquidityUsd?: number | null;
  mintAuthorityRevoked?: boolean | null; // true = revoked (safe), false = still set, null = unknown
  freezeAuthorityRevoked?: boolean | null;
  top10HoldersPct?: number | null;
  gtScore?: number | null;
}

export interface LookalikeMatch {
  trusted: TrustedContact;
  prefixLen: number;
  suffixLen: number;
  rule: "4+4" | "3+3" | "3+2+dust" | "prefix-only-5";
}

export interface ScanLookalike {
  address: string;
  pretendsToBe: TrustedContact;
  prefixLen: number;
  suffixLen: number;
  appearedAt?: string;
  dustAmount?: number;
  dustSymbol?: string;
  dustUsd?: number;
}

export interface ScanFakeToken {
  mint: string;
  showsAs: string;
  symbol: string;
  name?: string;
  reason: string;
  /** Plain-language C6 risk flags for this token, when CoinGecko data exists. */
  riskFlags?: string[];
}

export interface ScanHeldToken {
  mint: string;
  symbol: string | null;
  name?: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  coingeckoCoinId: string | null;
}

export interface ScanResult {
  address: string;
  windowDays: number;
  lookalikes: ScanLookalike[];
  fakeTokens: ScanFakeToken[];
  heldTokens: ScanHeldToken[];
  trustedContacts: TrustedContact[];
  historyAvailable: boolean;
  historyNote?: string;
}

export function verdictOf(checks: CheckResult[]): Verdict {
  if (checks.some((c) => c.status === "fail")) return "block";
  if (checks.some((c) => c.status === "warn")) return "caution";
  return "pass";
}
