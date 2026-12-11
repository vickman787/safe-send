import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";

/**
 * Milestone 4 — the send flow (spec §6).
 *
 * The order is fixed: build the transaction, simulate it, and only then ask the
 * wallet to sign. Nothing is signed or sent before simulation passes, and the
 * app never holds funds or asks for a seed phrase.
 *
 * A real send needs a real wallet and a real recipient. In demo mode the
 * fixture addresses are illustrative strings, so building a real transaction
 * fails with a plain-language error instead of a fabricated signature.
 */

export const SOL_MINT = "So11111111111111111111111111111111111111112";

/** Rent-exempt size of a token account, in bytes (spl-token AccountLayout). */
const TOKEN_ACCOUNT_SIZE = 165;

export class SendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SendError";
  }
}

/**
 * Convert a human amount (e.g. 10.5 USDC) to base units (e.g. 10_500_000 for
 * 6 decimals) using string maths, so 0.1 + 0.2 style float errors never creep
 * in. Throws a SendError on bad input.
 */
export function toBaseUnits(amount: number, decimals: number): bigint {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new SendError("Enter an amount greater than zero.");
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new SendError("This token's decimals could not be read.");
  }
  const text = String(amount);
  if (/e/i.test(text)) {
    throw new SendError("Enter the amount as a plain number, without exponents.");
  }
  const [whole, frac = ""] = text.split(".");
  if (frac.length > decimals) {
    throw new SendError(`This token only supports ${decimals} decimal places.`);
  }
  const digits = `${whole}${frac.padEnd(decimals, "0")}`.replace(/^0+(?=\d)/, "");
  return BigInt(digits === "" ? "0" : digits);
}

export function lamportsToSol(lamports: number): number {
  return lamports / LAMPORTS_PER_SOL;
}

export function formatSol(lamports: number): string {
  return `${lamportsToSol(lamports).toFixed(6)} SOL`;
}

export interface SendPlan {
  transaction: Transaction;
  /** True when the recipient has no token account yet and one must be created. */
  needsAta: boolean;
  /** Rent for the new token account, in lamports (0 when no account is needed). */
  rentLamports: number;
  decimals: number;
  recipientAta: string;
  isNativeSol: boolean;
}

async function readDecimals(connection: Connection, mint: PublicKey): Promise<number> {
  const parsed = await connection.getParsedAccountInfo(mint);
  const info = parsed.value?.data as
    | { parsed?: { info?: { decimals?: number } } }
    | undefined;
  const decimals = info?.parsed?.info?.decimals;
  if (typeof decimals !== "number") {
    throw new SendError("Could not read this token. Try again in a moment.");
  }
  return decimals;
}

export interface BuildTransferInput {
  connection: Connection;
  payer: PublicKey;
  recipient: string;
  mint: string;
  amount: number;
}

/**
 * Build the transfer transaction. For an SPL token this is a transferChecked,
 * creating the recipient's token account first when needed (the rent for that
 * account is returned so the UI can show it before anything is signed). For
 * SOL itself it is a plain SOL transfer. The transaction is NOT signed here.
 */
export async function buildTransfer(input: BuildTransferInput): Promise<SendPlan> {
  const { connection, payer } = input;
  let recipient: PublicKey;
  let mint: PublicKey;
  try {
    recipient = new PublicKey(input.recipient);
    mint = new PublicKey(input.mint);
  } catch {
    throw new SendError("That does not look like a real Solana address.");
  }
  const tx = new Transaction();
  tx.feePayer = payer;

  if (input.mint === SOL_MINT) {
    const lamports = toBaseUnits(input.amount, 9);
    if (lamports > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new SendError("That amount is too large to send.");
    }
    tx.add(SystemProgram.transfer({ fromPubkey: payer, toPubkey: recipient, lamports: Number(lamports) }));
    const { blockhash } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    return {
      transaction: tx, needsAta: false, rentLamports: 0, decimals: 9,
      recipientAta: recipient.toBase58(), isNativeSol: true,
    };
  }

  const decimals = await readDecimals(connection, mint);
  const amountBase = toBaseUnits(input.amount, decimals);
  const sourceAta = await getAssociatedTokenAddress(mint, payer, false, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);
  const recipientAta = await getAssociatedTokenAddress(mint, recipient, false, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID);

  const sourceAccount = await connection.getAccountInfo(sourceAta);
  if (!sourceAccount) {
    throw new SendError("You do not hold this token in your wallet, so there is nothing to send.");
  }
  let rentLamports = 0;
  let needsAta = false;
  const recipientAccount = await connection.getAccountInfo(recipientAta);
  if (!recipientAccount) {
    needsAta = true;
    rentLamports = await connection.getMinimumBalanceForRentExemption(TOKEN_ACCOUNT_SIZE);
    tx.add(createAssociatedTokenAccountInstruction(payer, recipientAta, recipient, mint, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID));
  }
  tx.add(
    createTransferCheckedInstruction(sourceAta, mint, recipientAta, payer, amountBase, decimals, [], TOKEN_PROGRAM_ID),
  );
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  return {
    transaction: tx, needsAta, rentLamports, decimals,
    recipientAta: recipientAta.toBase58(), isNativeSol: false,
  };
}

export interface SimulationResult {
  ok: boolean;
  error?: string;
  logs: string[];
  /** Estimated network fee in lamports, when the RPC could tell us. */
  feeLamports: number | null;
}

/** Simulate a built transaction. Returns a plain-language result; never signs. */
export async function simulateTransfer(connection: Connection, tx: Transaction): Promise<SimulationResult> {
  let feeLamports: number | null = null;
  try {
    const fee = await connection.getFeeForMessage(tx.compileMessage(), "confirmed");
    feeLamports = fee.value;
  } catch {
    feeLamports = null;
  }
  const res = await connection.simulateTransaction(tx);
  if (res.value.err) {
    const detail = typeof res.value.err === "string" ? res.value.err : JSON.stringify(res.value.err);
    return { ok: false, error: `The network refused this transaction (${detail}). Nothing was sent.`, logs: res.value.logs ?? [], feeLamports };
  }
  return { ok: true, logs: res.value.logs ?? [], feeLamports };
}
