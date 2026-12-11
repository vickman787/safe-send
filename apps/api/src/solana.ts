import type { RecipientStats, Transfer, TrustedContact } from "@safe-send/core";
import { isValidAddress } from "@safe-send/core";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const MAX_SIGNATURES = 1000;
const MAX_PARSED_TX = 50;
const WINDOW_DAYS = 90;

export class SolanaRpcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SolanaRpcError";
  }
}

interface RpcSignature {
  signature: string;
  blockTime: number | null;
  err: unknown;
}

/** Minimal Solana JSON-RPC client over fetch. No key is sent by default; the URL may contain one. */
export class SolanaRpc {
  constructor(private rpcUrl: string) {}

  private async call<T>(method: string, params: unknown[]): Promise<T> {
    const res = await fetch(this.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!res.ok) throw new SolanaRpcError(`Solana RPC: ${res.status} on ${method}`);
    const json = (await res.json()) as { result?: T; error?: { message: string } };
    if (json.error) throw new SolanaRpcError(`Solana RPC: ${json.error.message} (${method})`);
    return json.result as T;
  }

  async getHealth(): Promise<string> {
    return this.call<string>("getHealth", []);
  }

  /** Native SOL balance in SOL (not lamports). */
  async getSolBalance(address: string): Promise<number> {
    const r = await this.call<{ value: number }>("getBalance", [address]);
    return (r.value ?? 0) / 1e9;
  }

  async getSignatures(address: string, limit = MAX_SIGNATURES): Promise<RpcSignature[]> {
    return this.call<RpcSignature[]>("getSignaturesForAddress", [address, { limit }]);
  }

  async getParsedTransaction(signature: string): Promise<ParsedTx | null> {
    return this.call<ParsedTx | null>("getTransaction", [signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]);
  }

  /** Token accounts owned by `owner`: [{ mint, address, amount }]. */
  async getTokenAccounts(owner: string): Promise<{ mint: string; address: string; amount: number }[]> {
    const r = await this.call<{ value: { pubkey: string; account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number } } } } } }[] }>(
      "getTokenAccountsByOwner",
      [owner, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }],
    );
    return (r.value ?? []).map((v) => ({
      mint: v.account.data.parsed.info.mint,
      address: v.pubkey,
      amount: v.account.data.parsed.info.tokenAmount.uiAmount ?? 0,
    }));
  }

  /** Owner of a token account (for resolving a transfer counterparty). */
  async getTokenAccountOwner(tokenAccount: string): Promise<string | null> {
    try {
      const r = await this.call<{ value: { data: { parsed: { info: { owner: string } } } } | null }>("getAccountInfo", [tokenAccount, { encoding: "jsonParsed" }]);
      return r.value?.data?.parsed?.info?.owner ?? null;
    } catch {
      return null;
    }
  }

  async getMintInfo(mint: string): Promise<{ mintAuthority: string | null; freezeAuthority: string | null; decimals: number } | null> {
    try {
      const r = await this.call<{ value: { data: { parsed: { info: { mintAuthority: string | null; freezeAuthority: string | null; decimals: number } } } } | null }>(
        "getAccountInfo",
        [mint, { encoding: "jsonParsed" }],
      );
      const info = r.value?.data?.parsed?.info;
      return info ? { mintAuthority: info.mintAuthority ?? null, freezeAuthority: info.freezeAuthority ?? null, decimals: info.decimals } : null;
    } catch {
      return null;
    }
  }
}

interface ParsedTx {
  blockTime: number | null;
  meta: { err: unknown; preBalances: number[]; postBalances: number[]; preTokenBalances?: { accountIndex: number; mint: string; uiTokenAmount: { uiAmount: number | null } }[]; postTokenBalances?: { accountIndex: number; mint: string; uiTokenAmount: { uiAmount: number | null } }[] } | null;
  transaction: {
    message: {
      accountKeys: { pubkey: string }[];
      instructions: { programId: string; parsed?: { type: string; info: Record<string, unknown> } }[];
    };
  };
}

interface AccountMaps {
  ownerTokenAccounts: Map<string, string>; // token account -> mint
  ownerByTokenAccount: Map<string, string>; // token account -> wallet owner (cached)
}

/**
 * Read an owner's history from Solana RPC: outgoing/incoming transfers over the
 * last 90 days (up to 1,000 signatures, at most 50 transactions parsed in full).
 * SPL transfers come from parsed token-transfer instructions; SOL transfers from
 * parsed system transfers. Amounts in USD need a price lookup, which the caller
 * supplies per mint; without a price, amountUsd stays undefined (never invented).
 */
export async function readHistory(
  rpc: SolanaRpc,
  owner: string,
  priceUsdByMint: (mint: string) => number | undefined,
): Promise<{ incoming: Transfer[]; outgoing: Transfer[]; trusted: TrustedContact[]; historyAvailable: boolean; note?: string }> {
  const empty = { incoming: [] as Transfer[], outgoing: [] as Transfer[], trusted: [] as TrustedContact[], historyAvailable: false, note: "History could not be read." };
  try {
    const tokenAccounts = await rpc.getTokenAccounts(owner).catch(() => [] as { mint: string; address: string; amount: number }[]);
    // Incoming token transfers often do not include the wallet owner in the
    // transaction's account keys (only the owner's token account), so
    // signatures for the owner alone miss planted dust. Query the owner's
    // token accounts too and merge, de-duplicated by signature.
    const sigLists = await Promise.all([
      rpc.getSignatures(owner, MAX_SIGNATURES),
      ...tokenAccounts.slice(0, 20).map((t) => rpc.getSignatures(t.address, MAX_SIGNATURES).catch(() => [] as RpcSignature[])),
    ]);
    const bySignature = new Map<string, RpcSignature>();
    for (const list of sigLists) for (const s of list) if (!bySignature.has(s.signature)) bySignature.set(s.signature, s);
    const sigs = [...bySignature.values()].sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));
    const cutoff = Date.now() - WINDOW_DAYS * 24 * 3600 * 1000;
    const recent = sigs.filter((s) => s.blockTime !== null && s.blockTime * 1000 >= cutoff && !s.err);
    const maps: AccountMaps = {
      ownerTokenAccounts: new Map(tokenAccounts.map((t) => [t.address, t.mint])),
      ownerByTokenAccount: new Map(),
    };
    const incoming: Transfer[] = [];
    const outgoing: Transfer[] = [];
    for (const sig of recent.slice(0, MAX_PARSED_TX)) {
      const tx = await rpc.getParsedTransaction(sig.signature).catch(() => null);
      if (!tx || !tx.meta || tx.meta.err) continue;
      const ts = new Date((tx.blockTime ?? 0) * 1000).toISOString();
      for (const ix of tx.transaction.message.instructions) {
        const parsed = ix.parsed;
        if (!parsed) continue;
        if (ix.programId === TOKEN_PROGRAM && (parsed.type === "transfer" || parsed.type === "transferChecked")) {
          const info = parsed.info as { source: string; destination: string; amount?: string; tokenAmount?: { uiAmount: number } };
          const mint = maps.ownerTokenAccounts.get(info.source) ?? maps.ownerTokenAccounts.get(info.destination);
          const amount = info.tokenAmount?.uiAmount ?? (info.amount ? Number(info.amount) : 0);
          const srcOwner = await resolveOwner(rpc, maps, info.source, owner);
          const dstOwner = await resolveOwner(rpc, maps, info.destination, owner);
          if (!mint || !srcOwner || !dstOwner) continue;
          const price = priceUsdByMint(mint);
          const transfer: Transfer = {
            from: srcOwner, to: dstOwner, mint, amount,
            amountUsd: price !== undefined ? amount * price : undefined,
            timestamp: ts, signature: sig.signature,
          };
          if (srcOwner === owner) outgoing.push(transfer);
          if (dstOwner === owner) incoming.push(transfer);
        } else if (parsed.type === "transfer" && typeof parsed.info?.lamports === "number") {
          const info = parsed.info as { source: string; destination: string; lamports: number };
          const amount = info.lamports / 1e9;
          const transfer: Transfer = {
            from: info.source, to: info.destination, mint: SOL_MINT, symbol: "SOL", amount,
            amountUsd: undefined, timestamp: ts, signature: sig.signature,
          };
          if (info.source === owner) outgoing.push(transfer);
          if (info.destination === owner) incoming.push(transfer);
        }
      }
    }
    const trustedMap = new Map<string, TrustedContact>();
    for (const tx of outgoing) {
      if (tx.amountUsd !== undefined && tx.amountUsd < 0.01) continue;
      const prev = trustedMap.get(tx.to);
      if (!prev || tx.timestamp > (prev.lastPaidAt ?? "")) {
        trustedMap.set(tx.to, { address: tx.to, lastPaidAt: tx.timestamp, lastPaidSymbol: tx.symbol, lastPaidUsd: tx.amountUsd, source: "history" });
      }
    }
    return { incoming, outgoing, trusted: [...trustedMap.values()], historyAvailable: true };
  } catch (e) {
    return { ...empty, note: e instanceof Error ? e.message : "History could not be read." };
  }
}

async function resolveOwner(rpc: SolanaRpc, maps: AccountMaps, tokenAccount: string, owner: string): Promise<string | null> {
  if (isValidAddress(tokenAccount) && maps.ownerTokenAccounts.has(tokenAccount)) return owner;
  const cached = maps.ownerByTokenAccount.get(tokenAccount);
  if (cached) return cached;
  const resolved = await rpc.getTokenAccountOwner(tokenAccount);
  if (resolved) maps.ownerByTokenAccount.set(tokenAccount, resolved);
  return resolved;
}

/** Recipient activity from signature history (parsed transactions capped at 50). */
export async function readRecipientStats(rpc: SolanaRpc, address: string): Promise<RecipientStats | null> {
  try {
    const sigs = await rpc.getSignatures(address, MAX_SIGNATURES);
    if (sigs.length === 0) {
      return { address, receivedNonDustCount: 0, sentCount: 0, sentToDistinctCount: 0, onlyTinySends: false };
    }
    const oldest = sigs[sigs.length - 1];
    const firstSeenAt = oldest.blockTime ? new Date(oldest.blockTime * 1000).toISOString() : undefined;
    // Count distinct counterparties from the most recent parsed transactions.
    const { incoming, outgoing } = await readHistory(rpc, address, () => undefined).catch(() => ({ incoming: [] as Transfer[], outgoing: [] as Transfer[] }));
    const nonDustIn = incoming.filter((t) => t.amount !== 0).length;
    const distinctOut = new Set(outgoing.map((t) => t.to)).size;
    const tinyOut = outgoing.filter((t) => t.amountUsd === undefined || t.amountUsd < 0.01);
    return {
      address, firstSeenAt,
      receivedNonDustCount: nonDustIn,
      sentCount: outgoing.length,
      sentToDistinctCount: distinctOut,
      onlyTinySends: outgoing.length > 0 && tinyOut.length === outgoing.length,
    };
  } catch {
    return null;
  }
}
