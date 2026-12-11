import { describe, expect, it, vi } from "vitest";
import { readHistory, SolanaRpc, type SolanaRpc as SolanaRpcType } from "./solana.js";

const ME = "CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA";
const ADA = "3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf";
const LOOK = "3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf";
const USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
const ME_ATA = "2KcTjFJL9c3bzK4nDMtQfz19CzyDmvNvgut1pyA8iatk";
const ADA_ATA = "4rqSpXkRDdz3iQSEvV4KvuCMSh6rnYt5tP3itcFrzsmt";
const LOOK_ATA = "3mHPomEtNJrqmZtVmZaPGgMKuwveoRFG6ZcinoLeSMhs";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

function parsedTx(blockTime: number, source: string, destination: string, uiAmount: number) {
  return {
    blockTime,
    meta: { err: null, preBalances: [], postBalances: [] },
    transaction: {
      message: {
        accountKeys: [{ pubkey: source }, { pubkey: destination }],
        instructions: [{
          programId: TOKEN_PROGRAM,
          parsed: { type: "transferChecked", info: { source, destination, tokenAmount: { uiAmount } } },
        }],
      },
    },
  };
}

describe("readHistory", () => {
  it("finds incoming dust sent to the owner's token account, not the owner address", async () => {
    const now = Math.floor(Date.now() / 1000);
    const txs: Record<string, unknown> = {
      payAda: parsedTx(now - 60, ME_ATA, ADA_ATA, 1),
      dustBack: parsedTx(now - 56, LOOK_ATA, ME_ATA, 0.000001),
      dustOut: parsedTx(now - 59, ME_ATA, LOOK_ATA, 0.000001),
    };
    const rpc = {
      getTokenAccounts: async () => [{ mint: USDT, address: ME_ATA, amount: 0.05 }],
      getSignatures: async (address: string) => {
        if (address === ME) return [{ signature: "payAda", blockTime: now - 60, err: null }, { signature: "dustOut", blockTime: now - 59, err: null }];
        if (address === ME_ATA) return [{ signature: "dustBack", blockTime: now - 56, err: null }, { signature: "payAda", blockTime: now - 60, err: null }];
        return [];
      },
      getParsedTransaction: async (sig: string) => txs[sig] ?? null,
      getTokenAccountOwner: async (ata: string) => (ata === ADA_ATA ? ADA : ata === LOOK_ATA ? LOOK : null),
    } as unknown as SolanaRpcType;

    const history = await readHistory(rpc, ME, () => 1);
    expect(history.historyAvailable).toBe(true);
    expect(history.incoming).toHaveLength(1);
    expect(history.incoming[0]).toMatchObject({ from: LOOK, to: ME, amount: 0.000001, amountUsd: 0.000001 });
    expect(history.outgoing.map((t) => t.to)).toEqual(expect.arrayContaining([ADA, LOOK]));
    // Dust recipient is not a trusted contact; only Ada's Shop is.
    expect(history.trusted.map((t) => t.address)).toEqual([ADA]);
  });
});

describe("SolanaRpc.getTokenAccounts", () => {
  it("calls getTokenAccountsByOwner (the real RPC method name)", async () => {
    let method = "";
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      method = JSON.parse(init.body).method;
      return {
        ok: true,
        json: async () => ({ result: { value: [{ pubkey: ME_ATA, account: { data: { parsed: { info: { mint: USDT, tokenAmount: { uiAmount: 0.05 } } } } } }] } }),
      };
    });
    try {
      const accounts = await new SolanaRpc("https://example.invalid").getTokenAccounts(ME);
      expect(method).toBe("getTokenAccountsByOwner");
      expect(accounts).toEqual([{ mint: USDT, address: ME_ATA, amount: 0.05 }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
