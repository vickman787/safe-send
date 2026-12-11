# Demo — Safe Send

Status: **demo transactions DONE 2026-12-11 ~08:46 WAT, block verified from onchain history (see below).** Demo wallets were created 2026-12-10 (burner wallets, created by the builder at the user's explicit request). Keypair files live ONLY in `~/workspace/safe-send-demo-keys/` (chmod 700, outside the repo, never committed). **Funding CONFIRMED onchain 2026-12-10 ~22:54 WAT: Me has 1.05 USDT + 0.01 SOL, Ada's Shop has 0.02 SOL.** Demo stablecoin is **USDT** (switched from USDC 2026-12-10 evening, user has USDT — same amounts, same block). **Lookalike FOUND 2026-12-11:** `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf` (starts `3zg`, ends `gf`, verified with `solana-keygen pubkey`); keypair file is in `~/workspace/safe-send-demo-keys/` only.

Demo transactions (all confirmed/finalized on Solana mainnet-beta, 2026-12-11):
1. Ada's Shop → lookalike, 0.01 SOL (funding, from Ada's Shop never Me) — [`2YRsB4k3P2aCQvxSBabGpwwLxuMhW4tPaiTtDBksSmP4uQqVSMZbM6zsLsgUsPwobrZEFN77Wx8Kfmnd42SLs2RG`](https://solscan.io/tx/2YRsB4k3P2aCQvxSBabGpwwLxuMhW4tPaiTtDBksSmP4uQqVSMZbM6zsLsgUsPwobrZEFN77Wx8Kfmnd42SLs2RG), 08:44:45 WAT.
2. Me → Ada's Shop, 1 USDT — [`48hTF1pMyHQGhqhWf39MkHRcz9oXovBocpPSV4g1Jn48gKJvAf2e8HfXMStxuUate3Avp8bk5M8fjqithmE1y5MD`](https://solscan.io/tx/48hTF1pMyHQGhqhWf39MkHRcz9oXovBocpPSV4g1Jn48gKJvAf2e8HfXMStxuUate3Avp8bk5M8fjqithmE1y5MD), 08:46:02 WAT.
3. Me → lookalike, 0.000001 USDT dust — [`wjQ8SPRiemL4Kbj3TNi5Nv7aAb7yXnBr379PEhmmiWSG68fcY4ssCfs4x61UioNEspfi5fiAX2S2Zk6hwgs3sp6`](https://solscan.io/tx/wjQ8SPRiemL4Kbj3TNi5Nv7aAb7yXnBr379PEhmmiWSG68fcY4ssCfs4x61UioNEspfi5fiAX2S2Zk6hwgs3sp6), 08:46:03 WAT.
4. Lookalike → Me, 0.000001 USDT dust back — [`46eUBDaNaNXASdxjuoPyuUyffJXFtLKBfWdtdRM5nh2PyCmYRhjovVcpnAh2PUNMTGzUGzJS3xadwC1uiKy8qqFq`](https://solscan.io/tx/46eUBDaNaNXASdxjuoPyuUyffJXFtLKBfWdtdRM5nh2PyCmYRhjovVcpnAh2PUNMTGzUGzJS3xadwC1uiKy8qqFq), 08:46:06 WAT, **4 seconds after the 1 USDT payment**.

Final balances after the demo sends: Me 0.05 USDT + 0.00848105 SOL; Ada's Shop 1 USDT + 0.009995 SOL; lookalike 0 USDT + 0.009995 SOL.

**Block verified 2026-12-11 from live onchain history** (RPC history reader + core checks, USDT priced at $1 only to classify dust): verdict **block**, C1 fail (first 3 / last 2 match Ada's Shop, rule `3+2+dust`), C2 fail (0.000001 USDT planted, 0 minutes / 4 seconds after the real payment), and the wallet scan finds the lookalike pretending to be Ada's Shop with Ada's Shop as the only trusted contact. C3/C5/C6 still need CoinGecko data: the local API has no `COINGECKO_API_KEY` in `.env`, so a live app scan/check returns 503 until the user pastes the key there or it is set in Vercel env vars.

Two history-reader bugs were found and fixed while verifying: the RPC method is `getTokenAccountsByOwner` (not `getParsedTokenAccountsByOwner`, which silently dropped every SPL transfer), and incoming dust to the owner's token account was missed because only the owner address's signatures were queried (token-account signatures are now merged in). Scan history is also priced now, so dust is recognised and dust recipients are not trusted contacts.

## What the demo proves

A real poisoning case, built between the user's own wallets:

- **Me** sends **1 USDT** to **Ada's Shop** (a real payment).
- A **lookalike** of Ada's Shop — same first 3 and last 2 characters — sends
  **0.000001 USDT** of dust back to Me, minutes after the real payment.
- SafeSend, connected as Me, then shows a real **C1 + C2 block** on the
  lookalike: prefix>=3, suffix>=2 **plus planted dust** (the `3+2+dust` rule).
  See `docs/DECISIONS.md` for why 3+2 alone is only a warn.

## Before you start

- Phantom or Solflare, with a little SOL and USDT in **Me**.
  Me needs about **1.000001 USDT** and about **0.01 SOL** for fees and rent.
- **Ada's Shop** needs about **0.02 SOL** (it funds the lookalike, see step 4).
- The Solana CLI installed on your computer, for `solana-keygen` and
  `spl-token` (`solana --version` and `spl-token --version` should both answer).
  The CoinGecko key must be set for the app you test against: `COINGECKO_API_KEY`
  in `~/workspace/safe-send/.env` for local testing, or in the Vercel
  environment variables for the deployed app. Without it, live checks return
  an error and only the labelled demo fixture works.
- Do the whole setup in one sitting, and scan/check promptly afterwards.
  SafeSend reads at most 50 transactions per check, so do not make lots of
  other transfers from Me in between, or the demo transactions fall out of
  the window it reads.

## Step by step

### 1. Create the two wallets

Done 2026-12-10 by the builder (burner wallets, user-authorised). Keypair
files are in `~/workspace/safe-send-demo-keys/` (`me.json`, `adas-shop.json`),
outside the repo:

- **Me** — `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA`
- **Ada's Shop** — `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf`

Funding — DONE, confirmed onchain 2026-12-10 ~22:54 WAT:
- To **Me**: about **1.05 USDT** and about **0.01 SOL** (1 USDT for step 2,
  0.000001 USDT dust for step 5, plus fees and about 0.002 SOL rent for the
  lookalike's USDT account).
- To **Ada's Shop**: about **0.02 SOL** (it funds the lookalike in step 4).

### 2. Me sends 1 USDT to Ada's Shop

In Phantom, from Me, send **1 USDT** to Ada's Shop. Note the time. This is
the real payment that makes Ada's Shop a trusted contact, and the payment
the dust has to follow within minutes.

### 3. Grind a lookalike of Ada's Shop

Take the **first 3** and **last 2** characters of Ada's Shop address. On your
computer, in an empty folder, run:

```sh
solana-keygen grind --starts-and-ends-with <first3>:<last2>:1
```

For example, if Ada's Shop starts with `Ada` and ends with `9p`:

```sh
solana-keygen grind --starts-and-ends-with Ada:9p:1
```

Use the exact characters, capitals included — grinding is case-sensitive.
3+2 is fast on a laptop, usually seconds to a few minutes. Do not grind 4+4;
it can take hours.

When a match is found, the command writes the keypair to a file named after
the address, `<lookalike-address>.json`, in the folder you ran it in, and
prints the address. **That file is the wallet.** Keep it on your computer,
never upload it anywhere, and never put it in the repo.

Check it matches before going on:

```sh
solana-keygen pubkey <lookalike-address>.json
```

It must print the same address the grind found.

### 4. Fund the lookalike with SOL — from Ada's Shop, never from Me

The lookalike needs a little SOL to pay the fee for sending the dust back.
Send **0.01 SOL** to the lookalike **from Ada's Shop**.

**Do not send this SOL from Me.** Any SOL Me sends to the lookalike makes
SafeSend treat the lookalike as an address Me paid — the history reader
cannot tell a tiny SOL transfer from a real payment, because SOL transfers
carry no dollar value in the data it reads, so the dust filter does not
apply to them. Funding from Me would make the check pass instead of block,
and the demo would be ruined. Funding from Ada's Shop keeps Me's history
clean: Me never pays the lookalike anything except the dust in step 5,
which is under $0.01 and is filtered out.

### 5. Me sends the dust to the lookalike

So the lookalike has dust to send back, Me sends it **0.000001 USDT**.
In Phantom, from Me, send 0.000001 USDT to the lookalike address. This is
under $0.01, so it does **not** make the lookalike a trusted contact.
Phantom creates the lookalike's USDT account for this first transfer; the
small rent for that account (about 0.002 SOL) is paid by Me.

### 6. The lookalike sends the dust back to Me

Do this within a few minutes of step 2, so the block shows the dust arriving
minutes after the real payment. From your computer, with the keypair file
from step 3:

```sh
spl-token transfer Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB 0.000001 <Me address> \
  --from <lookalike-address>.json --url mainnet-beta
```

The mint above is Tether's USDT mint on Solana (`Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB`, 6 decimals) — do **not** use the old USDC mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` here, the demo now runs on USDT.

Replace `<Me address>` with Me's address and `<lookalike-address>.json`
with the keypair file name. The amount is 0.000001 USDT — one base unit.

If you would rather do it in a wallet app, import the keypair into a wallet
that accepts a Solana keypair file, then send 0.000001 USDT to Me. Phantom
imports a base58 private key, so the JSON file has to be converted to base58
on your own computer first; never paste the key into a website to convert it.

**Only ever send dust between your own wallets.** Never send dust to anyone
else's wallet; that is the scam itself.

### 7. Check the block in SafeSend

1. Open SafeSend and connect the **Me** wallet.
2. **Scan wallet** on Me. You should see: 1 lookalike address (pretending
   to be Ada's Shop), 1 trusted contact (Ada's Shop).
3. **Check** — paste the lookalike address, 10 USDT, Run checks. You
   should see **"Stop. This looks like a copied address."** with:
   - C1 fail: first 3 and last 2 characters match Ada's Shop.
   - C2 fail: it sent you 0.000001 USDT, minutes after your real payment.
4. Click **"Send to Ada's Shop instead"** — the checks pass on the real
   address. That is the demo video's arc (spec §12).

## What to expect (honest limits)

- C4 may pass on the lookalike: the recipient-activity check counts any
  non-zero incoming transfer as a received payment, so the dust Me sent the
  lookalike in step 5 counts for it. The block still comes from C1 + C2,
  which is what the demo is proving. Recorded in `docs/DECISIONS.md`.
- The lookalike is less than a day old and has never received a real payment
  from anyone except the dust, so expect a C4 warning as well on some runs.
- If the scan shows no lookalike, the usual causes are: the dust was sent
  more than 90 days ago, more than 50 newer transactions from Me pushed the
  demo transactions out of the window, or the check ran before the dust
  transaction was confirmed — wait a minute and scan again.

## Demo addresses

Paste Me into **Wallet scan** (no wallet needed) to see the lookalike, or
paste the lookalike into **Check** as Me to see the block.

| Wallet | Address | Solscan |
|---|---|---|
| Me | CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA | [Solscan](https://solscan.io/account/CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA) |
| Ada's Shop | 3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf | [Solscan](https://solscan.io/account/3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf) |
| Lookalike (do not pay) | 3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf | [Solscan](https://solscan.io/account/3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf) |
| 0.01 SOL Ada's Shop → lookalike | 2YRsB4k3P2aCQvxSBabGpwwLxuMhW4tPaiTtDBksSmP4uQqVSMZbM6zsLsgUsPwobrZEFN77Wx8Kfmnd42SLs2RG | [Solscan](https://solscan.io/tx/2YRsB4k3P2aCQvxSBabGpwwLxuMhW4tPaiTtDBksSmP4uQqVSMZbM6zsLsgUsPwobrZEFN77Wx8Kfmnd42SLs2RG) |
| 1 USDT Me → Ada's Shop | 48hTF1pMyHQGhqhWf39MkHRcz9oXovBocpPSV4g1Jn48gKJvAf2e8HfXMStxuUate3Avp8bk5M8fjqithmE1y5MD | [Solscan](https://solscan.io/tx/48hTF1pMyHQGhqhWf39MkHRcz9oXovBocpPSV4g1Jn48gKJvAf2e8HfXMStxuUate3Avp8bk5M8fjqithmE1y5MD) |
| Dust Me → lookalike | wjQ8SPRiemL4Kbj3TNi5Nv7aAb7yXnBr379PEhmmiWSG68fcY4ssCfs4x61UioNEspfi5fiAX2S2Zk6hwgs3sp6 | [Solscan](https://solscan.io/tx/wjQ8SPRiemL4Kbj3TNi5Nv7aAb7yXnBr379PEhmmiWSG68fcY4ssCfs4x61UioNEspfi5fiAX2S2Zk6hwgs3sp6) |
| Dust lookalike → Me | 46eUBDaNaNXASdxjuoPyuUyffJXFtLKBfWdtdRM5nh2PyCmYRhjovVcpnAh2PUNMTGzUGzJS3xadwC1uiKy8qqFq | [Solscan](https://solscan.io/tx/46eUBDaNaNXASdxjuoPyuUyffJXFtLKBfWdtdRM5nh2PyCmYRhjovVcpnAh2PUNMTGzUGzJS3xadwC1uiKy8qqFq) |

## Labelled fixture

The real demo wallets and transactions now exist (see the status at the top),
and the app also has a "Try the demo" button. It calls
the API with `demo=true` and shows a clearly labelled fixture ("Demo data —
not a real poisoning case"). The fixture addresses are illustrative strings.
No fixture result is presented as a real check.

## Demo mode and sending (Milestone 4)

The demo check is a block, so the only send path it offers is the deliberate
"I understand the risk" override. In demo mode that path stops before signing
with a plain explanation: the fixture addresses are not real, so nothing can
be sent from the demo. A real send needs a real passed check on real addresses
with a connected wallet. The demo transactions above were sent with the
burner keypair files (transferChecked, mainnet-beta), not through the app UI.
