import { commonPrefixLen, commonSuffixLen, foldName, shortAddress } from "./address.js";
import { findCanonicalByMint, isImpostorMint, type CanonicalCoin } from "./canonical.js";
import type {
  CheckResult, LookalikeMatch, RecipientStats, ScanFakeToken, ScanHeldToken, ScanLookalike, ScanResult,
  TokenInfoInput, Transfer, TrustedContact, Verdict,
} from "./types.js";
import { verdictOf } from "./types.js";
export { verdictOf } from "./types.js";

export const DUST_USD = 0.01;
export const LARGE_AMOUNT_USD = 1000;
export const LOW_LIQUIDITY_USD = 10_000;
export const HIGH_TOP10_PCT = 50;

export interface CheckThresholds {
  prefixStrong: number; // 4
  suffixStrong: number; // 4
  prefixMedium: number; // 3
  suffixMedium: number; // 3
  prefixDust: number; // 3
  suffixDust: number; // 2
  prefixOnly: number; // 5
}

export const DEFAULT_THRESHOLDS: CheckThresholds = {
  prefixStrong: 4, suffixStrong: 4,
  prefixMedium: 3, suffixMedium: 3,
  prefixDust: 3, suffixDust: 2,
  prefixOnly: 5,
};

/**
 * Find the best lookalike match for `recipient` among `trusted` contacts.
 * Rules, in order (first hit wins):
 *  - prefix>=4 and suffix>=4  ("4+4", real attacks)
 *  - prefix>=3 and suffix>=3  ("3+3")
 *  - prefix>=3 and suffix>=2 AND the recipient planted dust (C2)  ("3+2+dust")
 *    — this is the spec demo case: a 3+2 lookalike is only a fail when it also
 *    planted itself in the owner's history. A 3+2 match with no dust is a warn.
 *  - prefix>=5 alone ("prefix-only-5")
 */
export function findLookalike(
  recipient: string,
  trusted: TrustedContact[],
  plantedDust: boolean,
  t: CheckThresholds = DEFAULT_THRESHOLDS,
): LookalikeMatch | null {
  let best: LookalikeMatch | null = null;
  let bestWarn: LookalikeMatch | null = null;
  for (const contact of trusted) {
    if (contact.address === recipient) continue;
    const prefixLen = commonPrefixLen(recipient, contact.address);
    const suffixLen = commonSuffixLen(recipient, contact.address);
    const rank = prefixLen + suffixLen;
    if (prefixLen >= t.prefixStrong && suffixLen >= t.suffixStrong) {
      if (!best || rank > best.prefixLen + best.suffixLen) best = { trusted: contact, prefixLen, suffixLen, rule: "4+4" };
    } else if (prefixLen >= t.prefixMedium && suffixLen >= t.suffixMedium) {
      if (!best || rank > best.prefixLen + best.suffixLen) best = { trusted: contact, prefixLen, suffixLen, rule: "3+3" };
    } else if (plantedDust && prefixLen >= t.prefixDust && suffixLen >= t.suffixDust) {
      if (!best || rank > best.prefixLen + best.suffixLen) best = { trusted: contact, prefixLen, suffixLen, rule: "3+2+dust" };
    } else if (prefixLen >= t.prefixOnly) {
      if (!bestWarn || rank > bestWarn.prefixLen + bestWarn.suffixLen) bestWarn = { trusted: contact, prefixLen, suffixLen, rule: "prefix-only-5" };
    } else if (plantedDust && prefixLen >= t.prefixDust && suffixLen >= t.suffixDust) {
      // unreachable by construction (covered above); kept for clarity
      if (!bestWarn) bestWarn = { trusted: contact, prefixLen, suffixLen, rule: "3+2+dust" };
    }
    // 3+2 with no dust: record as a warn candidate
    if (!plantedDust && prefixLen >= t.prefixDust && suffixLen >= t.suffixDust && !bestWarn) {
      bestWarn = { trusted: contact, prefixLen, suffixLen, rule: "3+2+dust" };
    }
  }
  return best ?? bestWarn;
}

/** C1 — Lookalike address. */
export function checkLookalike(
  recipient: string,
  trusted: TrustedContact[],
  plantedDust: boolean,
  historyAvailable: boolean,
  t: CheckThresholds = DEFAULT_THRESHOLDS,
): CheckResult {
  const exact = trusted.find((c) => c.address === recipient);
  if (exact) {
    return {
      id: "C1", status: "pass", source: "solana",
      title: "Same address you paid before",
      detail: exact.name
        ? `This is ${exact.name}, the same address you paid${exact.lastPaidAt ? ` on ${exact.lastPaidAt.slice(0, 10)}` : ""}.`
        : `This is the same address you paid${exact.lastPaidAt ? ` on ${exact.lastPaidAt.slice(0, 10)}` : ""}.`,
      evidence: [recipient],
    };
  }
  if (!historyAvailable && trusted.length === 0) {
    return {
      id: "C1", status: "warn", source: "solana",
      title: "Could not compare with people you paid",
      detail: "Your payment history could not be read, so this address could not be compared with addresses you have paid before. Check the full address yourself before sending.",
      evidence: [recipient],
    };
  }
  const match = findLookalike(recipient, trusted, plantedDust, t);
  if (match && (match.rule === "4+4" || match.rule === "3+3" || (match.rule === "3+2+dust" && plantedDust))) {
    const name = match.trusted.name ?? shortAddress(match.trusted.address);
    return {
      id: "C1", status: "fail", source: "solana",
      title: "This looks like a copied address",
      detail: `It starts and ends like ${name}, but the middle is different. First ${match.prefixLen} and last ${match.suffixLen} characters match. The ${Math.max(0, recipient.length - match.prefixLen - match.suffixLen)} in between don't.`,
      evidence: [recipient, match.trusted.address, `Rule: ${match.rule}`],
    };
  }
  if (match) {
    const name = match.trusted.name ?? shortAddress(match.trusted.address);
    return {
      id: "C1", status: "warn", source: "solana",
      title: "This address looks similar to one you paid",
      detail: `It shares ${match.prefixLen} characters at the start with ${name}. It has not planted itself in your history, but check the full address before sending.`,
      evidence: [recipient, match.trusted.address],
    };
  }
  return {
    id: "C1", status: "pass", source: "solana",
    title: "No copied address found",
    detail: "This address does not look like any address you have paid before.",
    evidence: [recipient],
  };
}

/** C2 — Planted in history: did the recipient send the owner dust? */
export function checkPlanted(
  recipient: string,
  incoming: Transfer[],
  outgoingToTrusted: Transfer[],
): CheckResult & { planted: boolean; minutesAfter?: number } {
  const dust = incoming.filter(
    (tx) => tx.from === recipient && (tx.amount === 0 || (tx.amountUsd !== undefined && tx.amountUsd < DUST_USD)),
  );
  if (dust.length === 0) {
    return { id: "C2", status: "pass", source: "solana", title: "Nothing planted in your history", detail: "This address has not sent you a tiny transfer.", evidence: [], planted: false };
  }
  const first = dust.sort((a, b) => a.timestamp.localeCompare(b.timestamp))[0];
  // Minutes after the most recent outgoing payment that happened before this dust.
  let minutesAfter: number | undefined;
  const before = outgoingToTrusted.filter((tx) => tx.timestamp <= first.timestamp).sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
  if (before) {
    minutesAfter = Math.round((new Date(first.timestamp).getTime() - new Date(before.timestamp).getTime()) / 60000);
  }
  return {
    id: "C2", status: "fail", source: "solana",
    title: "It planted itself in your history",
    detail: `This address sent you ${first.amount} ${first.symbol ?? "tokens"}${first.amountUsd !== undefined ? ` (about $${first.amountUsd.toFixed(4)})` : ""} on ${first.timestamp.slice(0, 10)}${minutesAfter !== undefined ? `, ${minutesAfter} minutes after your real payment` : ""}. Scammers do this so you copy the wrong address from your history.`,
    evidence: first.signature ? [first.signature, first.timestamp] : [first.timestamp],
    planted: true,
    minutesAfter,
  };
}

/** C3 — Real token: is this mint the real one for its symbol/name? */
export function checkToken(mint: string, info: TokenInfoInput | null, canonical: CanonicalCoin[]): CheckResult {
  if (!info) {
    return { id: "C3", status: "warn", source: "coingecko", title: "Token could not be checked", detail: "CoinGecko did not answer for this token, so it could not be verified. Do not send until it can be checked.", evidence: [mint] };
  }
  // Listed first: if CoinGecko lists this exact mint (by mint, or by the
  // coin id whose Solana mint this is), the token is real, however many
  // other listed coins share its symbol. The impostor test below is only
  // for mints CoinGecko does not list.
  const listedByMint = findCanonicalByMint(canonical, mint);
  const listedById = info.coingeckoCoinId
    ? canonical.find((c) => c.id === info.coingeckoCoinId && c.solanaMint === mint)
    : undefined;
  if (listedByMint || listedById) {
    return {
      id: "C3", status: "pass", source: "coingecko",
      title: `Your token is real ${info.symbol ?? "token"}`,
      detail: `${mint} is the real ${info.symbol ?? ""} address${info.priceUsd !== undefined && info.priceUsd !== null ? `, $${info.priceUsd.toFixed(2)}` : ""}. Verified by CoinGecko.`,
      evidence: [mint],
    };
  }
  const impostor = info.symbol ? isImpostorMint(canonical, info.symbol, info.name, mint) : undefined;
  if (impostor) {
    return {
      id: "C3", status: "fail", source: "coingecko",
      title: `Not the real ${info.symbol}`,
      detail: `This token is called ${info.symbol}${info.name ? ` (${info.name})` : ""}, but its address is not the real ${impostor.symbol} address. The real ${impostor.symbol} is ${impostor.solanaMint}.`,
      evidence: [mint, impostor.solanaMint],
    };
  }
  if (info.coingeckoCoinId) {
    return {
      id: "C3", status: "pass", source: "coingecko",
      title: `Your token is real ${info.symbol ?? "token"}`,
      detail: `${mint} is the real ${info.symbol ?? ""} address${info.priceUsd !== undefined && info.priceUsd !== null ? `, $${info.priceUsd.toFixed(2)}` : ""}. Verified by CoinGecko.`,
      evidence: [mint],
    };
  }
  if ((info.priceUsd === null || info.priceUsd === undefined) && (info.liquidityUsd === null || info.liquidityUsd === undefined || info.liquidityUsd === 0)) {
    return { id: "C3", status: "warn", source: "coingecko", title: "Token has no price or liquidity", detail: "CoinGecko knows this token but it has no price and no liquidity. It may be a fake token. Do not send it without checking.", evidence: [mint] };
  }
  return { id: "C3", status: "pass", source: "coingecko", title: "Token looks real", detail: `CoinGecko lists this token${info.priceUsd ? ` at $${info.priceUsd.toFixed(4)}` : ""}.`, evidence: [mint] };
}

/**
 * C4 — Recipient activity. `now` is supplied by the caller (the API passes
 * the current time); core never reads the clock itself.
 */
export function checkRecipientActivity(stats: RecipientStats | null, now: number): CheckResult {
  if (!stats) {
    return { id: "C4", status: "warn", source: "solana", title: "Recipient activity could not be checked", detail: "The recipient's history could not be read.", evidence: [] };
  }
  if (stats.onlyTinySends && stats.sentToDistinctCount >= 5) {
    return { id: "C4", status: "fail", source: "solana", title: "This address only sends tiny amounts to many wallets", detail: `It has sent tiny amounts to ${stats.sentToDistinctCount} different wallets and never received a real payment. That is how scam addresses behave.`, evidence: [stats.address] };
  }
  if (stats.receivedNonDustCount === 0) {
    return { id: "C4", status: "warn", source: "solana", title: "This address has never received a real payment", detail: "No one has ever sent it a real amount. It may be brand new, or it may be a copied address.", evidence: [stats.address] };
  }
  const ageH = stats.firstSeenAt ? (now - new Date(stats.firstSeenAt).getTime()) / 3600000 : undefined;
  if (ageH !== undefined && ageH < 24) {
    return { id: "C4", status: "warn", source: "solana", title: "This address is less than a day old", detail: "It first appeared recently. New addresses are not proof of a scam, but be careful with a first payment.", evidence: [stats.address] };
  }
  return { id: "C4", status: "pass", source: "solana", title: "Recipient has real activity", detail: `This address has received ${stats.receivedNonDustCount} real payment${stats.receivedNonDustCount === 1 ? "" : "s"}.`, evidence: [stats.address] };
}

/** C5 — Value check. */
export function checkValue(amount: number, priceUsd: number | null | undefined, currency: string, isFirstTime: boolean): CheckResult & { valueUsd?: number } {
  if (priceUsd === null || priceUsd === undefined) {
    return { id: "C5", status: "warn", source: "coingecko", title: "Value could not be shown", detail: "No CoinGecko price was available for this token, so the value in plain money could not be shown.", evidence: [] };
  }
  const valueUsd = amount * priceUsd;
  if (isFirstTime && valueUsd > LARGE_AMOUNT_USD) {
    return { id: "C5", status: "warn", source: "coingecko", title: "Large first payment", detail: `This is about $${valueUsd.toFixed(2)} (${currency}) to an address you have never paid. Send a small test first?`, evidence: [`$${valueUsd.toFixed(2)}`], valueUsd };
  }
  return { id: "C5", status: "pass", source: "coingecko", title: "Value shown in plain money", detail: `About $${valueUsd.toFixed(2)} (${currency}).`, evidence: [`$${valueUsd.toFixed(2)}`], valueUsd };
}

/**
 * Curated issuer-backed stablecoins (fix 3). Mint and freeze authority are
 * normal for these: the issuer must be able to mint, redeem, and freeze
 * under legal process, so warning on every everyday USDC/USDT payment only
 * teaches people to ignore warnings. Liquidity and holder-concentration
 * checks still apply. PYUSD and EURC Solana mints confirmed from CoinGecko
 * on 11 Dec 2026 (coin ids paypal-usd and euro-coin, C3 pass live).
 */
export const ISSUER_STABLECOINS: Record<string, { symbol: string; issuer: string }> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", issuer: "Circle" },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: "USDT", issuer: "Tether" },
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": { symbol: "PYUSD", issuer: "PayPal" },
  HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr: { symbol: "EURC", issuer: "Circle" },
};

export function issuerStablecoin(mint: string | undefined): { symbol: string; issuer: string } | undefined {
  return mint ? ISSUER_STABLECOINS[mint] : undefined;
}

/** Plain-language C6 risk flags for a token, shared by the C6 check and the wallet scan. */
export function tokenRiskFlags(info: TokenInfoInput | null): string[] {
  if (!info) return [];
  const problems: string[] = [];
  const issuerStable = issuerStablecoin(info.mint);
  if (!issuerStable && info.mintAuthorityRevoked === false) problems.push("whoever made this token can still make more of it");
  if (!issuerStable && info.freezeAuthorityRevoked === false) problems.push("whoever made this token can still freeze it in your wallet");
  if (info.liquidityUsd !== null && info.liquidityUsd !== undefined && info.liquidityUsd < LOW_LIQUIDITY_USD) {
    problems.push(`it has only about $${Math.round(info.liquidityUsd).toLocaleString()} of liquidity, so it may be hard to sell`);
  }
  if (info.top10HoldersPct !== null && info.top10HoldersPct !== undefined && info.top10HoldersPct > HIGH_TOP10_PCT) {
    problems.push(`the top 10 holders own ${info.top10HoldersPct.toFixed(1)}% of it`);
  }
  return problems;
}

/** C6 — Token risk (non-stablecoins): mint/freeze authority, liquidity, holder concentration. */
export function checkTokenRisk(info: TokenInfoInput | null, symbol: string): CheckResult {
  if (!info) {
    return { id: "C6", status: "warn", source: "coingecko", title: "Token risk could not be checked", detail: "No token data was available.", evidence: [] };
  }
  const problems = tokenRiskFlags(info);
  const issuerStable = issuerStablecoin(info.mint);
  const issuerNote = issuerStable
    ? `Issuer-controlled, as expected for ${issuerStable.symbol}: ${issuerStable.issuer} can freeze and mint.`
    : undefined;
  if (problems.length === 0) {
    return {
      id: "C6", status: "pass", source: "coingecko", title: "No token risk flags",
      detail: issuerNote ?? `${symbol} shows no mint, freeze, liquidity or holder-concentration warnings.`,
      evidence: issuerNote ? [issuerNote] : [],
    };
  }
  return {
    id: "C6", status: "warn", source: "coingecko", title: "Token risk flags",
    detail: `For ${symbol}: ${problems.join("; ")}.${issuerNote ? ` ${issuerNote}` : ""}`,
    evidence: problems,
  };
}

export interface RunChecksInput {
  owner?: string;
  recipient: string;
  mint: string;
  amount: number;
  currency: string;
  trusted: TrustedContact[];
  incoming: Transfer[];
  outgoingToTrusted: Transfer[];
  tokenInfo: TokenInfoInput | null;
  recipientStats: RecipientStats | null;
  canonical: CanonicalCoin[];
  historyAvailable: boolean;
  /** Current time in epoch ms, supplied by the caller. Core reads no clock. */
  now: number;
}

export interface RunChecksOutput {
  verdict: Verdict;
  checks: CheckResult[];
  valueUsd?: number;
  lookalike?: LookalikeMatch;
  trustedMatch?: TrustedContact;
}

export function runChecks(input: RunChecksInput): RunChecksOutput {
  const planted = checkPlanted(input.recipient, input.incoming, input.outgoingToTrusted);
  const c1 = checkLookalike(input.recipient, input.trusted, planted.planted, input.historyAvailable);
  const c3 = checkToken(input.mint, input.tokenInfo, input.canonical);
  const c4 = checkRecipientActivity(input.recipientStats, input.now);
  const isFirstTime = !input.trusted.some((c) => c.address === input.recipient);
  const c5 = checkValue(input.amount, input.tokenInfo?.priceUsd, input.currency, isFirstTime);
  const c6 = checkTokenRisk(input.tokenInfo, input.tokenInfo?.symbol ?? "token");
  const checks: CheckResult[] = [c1, planted, c3, c4, c5, c6];
  const match = findLookalike(input.recipient, input.trusted, planted.planted);
  return {
    verdict: verdictOf(checks),
    checks,
    valueUsd: c5.valueUsd,
    lookalike: match ?? undefined,
    trustedMatch: input.trusted.find((c) => c.address === input.recipient),
  };
}

/** Wallet scan: lookalikes in history, fake tokens held, trusted contacts. */
export function scanWallet(input: {
  owner: string;
  windowDays: number;
  incoming: Transfer[];
  outgoing: Transfer[];
  heldTokens: { mint: string; symbol: string; name?: string; amount: number }[];
  tokenInfos: Map<string, TokenInfoInput>;
  canonical: CanonicalCoin[];
  historyAvailable: boolean;
  historyNote?: string;
}): ScanResult {
  const trustedMap = new Map<string, TrustedContact>();
  for (const tx of input.outgoing) {
    if (tx.amountUsd !== undefined && tx.amountUsd < DUST_USD) continue;
    const prev = trustedMap.get(tx.to);
    if (!prev || tx.timestamp > (prev.lastPaidAt ?? "")) {
      trustedMap.set(tx.to, { address: tx.to, lastPaidAt: tx.timestamp, lastPaidSymbol: tx.symbol, lastPaidUsd: tx.amountUsd, source: "history" });
    }
  }
  const trusted = [...trustedMap.values()];
  const lookalikes: ScanLookalike[] = [];
  const seenSenders = new Map<string, Transfer>();
  for (const tx of input.incoming) {
    if (tx.amount !== 0 && !(tx.amountUsd !== undefined && tx.amountUsd < DUST_USD)) continue;
    if (!seenSenders.has(tx.from)) seenSenders.set(tx.from, tx);
  }
  for (const [sender, tx] of seenSenders) {
    const match = findLookalike(sender, trusted, true);
    if (match && (match.rule === "4+4" || match.rule === "3+3" || match.rule === "3+2+dust")) {
      lookalikes.push({
        address: sender, pretendsToBe: match.trusted, prefixLen: match.prefixLen, suffixLen: match.suffixLen,
        appearedAt: tx.timestamp, dustAmount: tx.amount, dustSymbol: tx.symbol, dustUsd: tx.amountUsd,
      });
    }
  }
  const fakeTokens: ScanFakeToken[] = [];
  for (const held of input.heldTokens) {
    // Native SOL is represented by the wrapped-SOL mint for pricing; it is
    // not an impostor token even though CoinGecko's canonical SOL entry
    // does not carry that mint.
    if (held.mint === "So11111111111111111111111111111111111111112") continue;
    const info = input.tokenInfos.get(held.mint);
    const impostor = isImpostorMint(input.canonical, held.symbol, held.name, held.mint);
    if (impostor) {
      fakeTokens.push({ mint: held.mint, showsAs: held.symbol, symbol: held.symbol, name: held.name, reason: `Not the real ${held.symbol} — no price, no liquidity. The real ${held.symbol} is a different address.`, riskFlags: tokenRiskFlags(info ?? null) });
      continue;
    }
    if (info && (info.priceUsd === null || info.priceUsd === undefined) && (info.liquidityUsd === null || info.liquidityUsd === undefined || info.liquidityUsd === 0) && !info.coingeckoCoinId) {
      const knownSymbols = input.canonical.map((c) => foldName(c.symbol));
      if (knownSymbols.includes(foldName(held.symbol))) {
        fakeTokens.push({ mint: held.mint, showsAs: held.symbol, symbol: held.symbol, name: held.name, reason: "CoinGecko says: not a listed coin, no price, no liquidity.", riskFlags: tokenRiskFlags(info) });
      }
    }
  }
  // Held-token balances, aggregated by mint (a wallet can hold several
  // token accounts for one mint), priced only when CoinGecko gave a price.
  // Unpriced tokens keep honest nulls, never an invented value.
  const heldByMint = new Map<string, ScanHeldToken>();
  for (const held of input.heldTokens) {
    if (!(held.amount > 0)) continue;
    const info = input.tokenInfos.get(held.mint);
    const priceUsd = info?.priceUsd ?? null;
    const prev = heldByMint.get(held.mint);
    const amount = (prev?.amount ?? 0) + held.amount;
    heldByMint.set(held.mint, {
      mint: held.mint,
      symbol: info?.symbol ?? (held.symbol && held.symbol !== "???" ? held.symbol : null),
      name: info?.name ?? held.name,
      amount,
      priceUsd,
      valueUsd: priceUsd !== null ? amount * priceUsd : null,
      coingeckoCoinId: info?.coingeckoCoinId ?? null,
    });
  }
  const heldTokens = [...heldByMint.values()].sort((a, b) =>
    (b.valueUsd ?? -1) - (a.valueUsd ?? -1) || b.amount - a.amount);
  return { address: input.owner, windowDays: input.windowDays, lookalikes, fakeTokens, heldTokens, trustedContacts: trusted, historyAvailable: input.historyAvailable, historyNote: input.historyNote };
}

export type { CheckResult, LookalikeMatch, RecipientStats, ScanFakeToken, ScanHeldToken, ScanLookalike, ScanResult, TokenInfoInput, Transfer, TrustedContact, Verdict };
