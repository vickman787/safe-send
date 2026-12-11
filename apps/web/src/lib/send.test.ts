import { describe, expect, it } from "vitest";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import {
  SOL_MINT,
  SendError,
  buildTransfer,
  formatSol,
  lamportsToSol,
  simulateTransfer,
  toBaseUnits,
} from "./send";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const PAYER = Keypair.generate().publicKey;
const RECIPIENT = Keypair.generate().publicKey;

/** A fake RPC connection: no network, no signing, no real money. */
function fakeConnection(opts: { missingAccounts?: Set<string>; decimals?: number; simErr?: unknown } = {}) {
  const missing = opts.missingAccounts ?? new Set<string>();
  return {
    getParsedAccountInfo: async () => ({
      value: { data: { parsed: { info: { decimals: opts.decimals ?? 6 } } } },
    }),
    getAccountInfo: async (pk: PublicKey) => (missing.has(pk.toBase58()) ? null : { lamports: 1_000_000 }),
    getMinimumBalanceForRentExemption: async () => 2_039_280,
    getLatestBlockhash: async () => ({ blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 }),
    getFeeForMessage: async () => ({ value: 5000 }),
    simulateTransaction: async () => ({ value: { err: opts.simErr ?? null, logs: ["Program log: ok"] } }),
  } as unknown as Connection;
}

describe("toBaseUnits", () => {
  it("converts 10 USDC at 6 decimals", () => {
    expect(toBaseUnits(10, 6)).toBe(10_000_000n);
  });

  it("converts dust 0.000001 exactly, without float error", () => {
    expect(toBaseUnits(0.000001, 6)).toBe(1n);
    expect(toBaseUnits(0.1, 6)).toBe(100_000n);
  });

  it("rejects zero, negative and non-finite amounts", () => {
    expect(() => toBaseUnits(0, 6)).toThrow(SendError);
    expect(() => toBaseUnits(-5, 6)).toThrow(SendError);
    expect(() => toBaseUnits(Number.NaN, 6)).toThrow(SendError);
  });

  it("rejects more decimals than the token supports", () => {
    expect(() => toBaseUnits(1.1234567, 6)).toThrow(/6 decimal/);
  });
});

describe("lamportsToSol / formatSol", () => {
  it("converts rent-exempt lamports to SOL", () => {
    expect(lamportsToSol(2_039_280)).toBeCloseTo(0.00203928);
    expect(formatSol(2_039_280)).toBe("0.002039 SOL");
  });
});

describe("buildTransfer (SPL)", () => {
  it("adds a create-account instruction plus transferChecked when the recipient has no token account", async () => {
    const recipientAta = await getAssociatedTokenAddress(new PublicKey(USDC), RECIPIENT);
    const conn = fakeConnection({ missingAccounts: new Set([recipientAta.toBase58()]) });
    const plan = await buildTransfer({ connection: conn, payer: PAYER, recipient: RECIPIENT.toBase58(), mint: USDC, amount: 10 });
    expect(plan.needsAta).toBe(true);
    expect(plan.rentLamports).toBe(2_039_280);
    expect(plan.decimals).toBe(6);
    expect(plan.isNativeSol).toBe(false);
    expect(plan.transaction.instructions.length).toBe(2);
    expect(plan.transaction.feePayer?.toBase58()).toBe(PAYER.toBase58());
    expect(plan.transaction.recentBlockhash).toBe("11111111111111111111111111111111");
  });

  it("builds a single transferChecked when the recipient already has a token account", async () => {
    const plan = await buildTransfer({ connection: fakeConnection(), payer: PAYER, recipient: RECIPIENT.toBase58(), mint: USDC, amount: 2.5 });
    expect(plan.needsAta).toBe(false);
    expect(plan.rentLamports).toBe(0);
    expect(plan.transaction.instructions.length).toBe(1);
  });

  it("refuses when the payer holds no such token", async () => {
    const sourceAta = await getAssociatedTokenAddress(new PublicKey(USDC), PAYER);
    const conn = fakeConnection({ missingAccounts: new Set([sourceAta.toBase58()]) });
    await expect(
      buildTransfer({ connection: conn, payer: PAYER, recipient: RECIPIENT.toBase58(), mint: USDC, amount: 10 }),
    ).rejects.toThrow(/do not hold this token/);
  });

  it("refuses an invalid recipient address in plain language", async () => {
    await expect(
      buildTransfer({ connection: fakeConnection(), payer: PAYER, recipient: "not-an-address", mint: USDC, amount: 10 }),
    ).rejects.toThrow(SendError);
  });
});

describe("buildTransfer (native SOL)", () => {
  it("builds a plain SOL transfer with 9 decimals", async () => {
    const plan = await buildTransfer({ connection: fakeConnection(), payer: PAYER, recipient: RECIPIENT.toBase58(), mint: SOL_MINT, amount: 0.5 });
    expect(plan.isNativeSol).toBe(true);
    expect(plan.needsAta).toBe(false);
    expect(plan.transaction.instructions.length).toBe(1);
    expect(plan.transaction.instructions[0].programId.toBase58()).toBe(SystemProgram.programId.toBase58());
  });
});

describe("simulateTransfer", () => {
  it("reports ok with the fee when the network accepts the transaction", async () => {
    const plan = await buildTransfer({ connection: fakeConnection(), payer: PAYER, recipient: RECIPIENT.toBase58(), mint: USDC, amount: 1 });
    const res = await simulateTransfer(fakeConnection(), plan.transaction);
    expect(res.ok).toBe(true);
    expect(res.feeLamports).toBe(5000);
  });

  it("reports the refusal plainly when the network rejects the transaction", async () => {
    const plan = await buildTransfer({ connection: fakeConnection(), payer: PAYER, recipient: RECIPIENT.toBase58(), mint: USDC, amount: 1 });
    const res = await simulateTransfer(fakeConnection({ simErr: "InsufficientFunds" }), plan.transaction);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/refused this transaction/);
    expect(res.error).toMatch(/Nothing was sent/);
  });
});
