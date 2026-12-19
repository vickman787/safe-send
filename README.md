<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo.svg" width="112" alt="Safe Send logo, two address bars with the middle highlighted">
  </picture>
</p>

<h1 align="center">Safe Send</h1>

<p align="center"><strong>Check before you send.</strong><br>
Safe Send checks the whole Solana recipient address against people you have paid, checks the token is the real one with CoinGecko data, shows the value in plain money, and only then lets you sign.</p>

<p align="center">
  Long Tail hackathon, Consumer Apps track · Team Verdikt Labs · Solana mainnet-beta · Token data by CoinGecko
</p>

> **For judges, in 60 seconds**
> Live app: [safesend.verdiktlabs.site](https://safesend.verdiktlabs.site), no wallet or install needed.
> Scan Me `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA`: expect 1 lookalike, Ada's Shop as the only trusted contact, balances priced by CoinGecko.
> Click **Check a payment from this wallet**, paste lookalike `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf`, USDT, amount 1: expect **block**, C1 and C2 fail.
> Check Ada's Shop `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf` with real USDC instead: expect a clean **pass**, all six checks green.
> Demo video (2:32): [youtu.be/3YdDuAhFE8s](https://youtu.be/3YdDuAhFE8s), the real no-wallet block and Ada's Shop clean pass with real USDC.

<p align="center">
  <img src="https://img.shields.io/badge/Long%20Tail-Consumer%20Apps-13A876" alt="Long Tail Consumer Apps track">
  <img src="https://img.shields.io/badge/Solana-mainnet--beta-0D1B2A" alt="Solana mainnet-beta">
  <img src="https://img.shields.io/badge/tests-91%20passing-13A876" alt="91 tests passing">
  <img src="https://img.shields.io/badge/scenarios-100%2F100-13A876" alt="100 of 100 synthetic scenarios">
  <img src="https://img.shields.io/badge/license-MIT-0D1B2A" alt="MIT license">
</p>

**A scammer plants an address that starts and ends like your shop's, sends
you dust so it sits in your history, and waits for you to copy the wrong
one. Safe Send compares the whole address against people you have
actually paid, checks the token is the real one with CoinGecko data, and
blocks the copy before you sign.**

> **What it means for your money.** You pay Ada's Shop every week. A
> lookalike address, same first 3 and last 2 characters, plants dust in
> your history seconds after a real payment. When you paste that
> lookalike to pay again, Safe Send stops you, shows the two addresses
> side by side with the differing middle highlighted, and offers the
> real Ada's Shop instead. Your money goes to the shop, not the copy.

**Live on Solana mainnet now.** The block and the clean pass below are
not fixtures. They run against real mainnet history and live CoinGecko
data, no wallet needed, and were re-verified on 19 Dec 2026.

[Live app](https://safesend.verdiktlabs.site) ·
[Demo video](https://youtu.be/3YdDuAhFE8s) ·
[Real demo proof](#real-demo-proof) ·
[100-wallet feedback](#feedback-100-wallet-scenario-run-17-dec-2026)

### What only Safe Send does

- **It checks the whole address, not the ends.** Wallets shorten
  addresses to the first and last characters, which is exactly the part
  the attacker copies. Safe Send compares every character against your
  real payment history and saved contacts, and highlights the middle
  that differs.
- **It treats planted dust as evidence, not noise.** A tiny transfer
  from a lookalike, timed right after a real payment, is the poisoning
  signature. Safe Send fails that check by name, with the timing shown.
- **It checks the token as well as the address.** CoinGecko decides
  whether the mint is the real USDC or USDT, what the payment is worth,
  and whether the token itself is risky. A fake token to a real address
  still gets stopped.
- **It works before you connect anything.** Scan any wallet read only,
  then check a payment as that wallet. A judge sees the real block with
  no wallet, no install, and no keys.
- **It never takes custody.** No Safe Send program, no seed phrase, no
  holding your money. It reads public history, checks it, builds a
  standard transfer, simulates it, and your wallet signs.

### What the evidence shows

1. **A real lookalike planted real dust 4 seconds after a real
   payment.** Me paid Ada's Shop 1 USDT on Solana mainnet, and the
   lookalike sent 0.000001 USDT dust back 4 seconds later. Every
   signature is listed in [Real demo proof](#real-demo-proof).
2. **Safe Send blocks that lookalike today.** Checking it as Me with
   1 USDT returns **block**, C1 and C2 fail, C3 confirms the token
   itself is real USDT through CoinGecko. Re-verified live 19 Dec 2026.
3. **The real shop passes cleanly.** Checking Ada's Shop as Me with
   real USDC returns **pass**, all six checks green, no warnings.
   Re-verified live 19 Dec 2026.
4. **Real USDC is never called fake.** Many CoinGecko coins share the
   symbol USDC, including bridged variants. Safe Send trusts the listed
   mint first, so real USDC passes and an unlisted impostor fails naming
   the real mint. Duplicate-symbol tests cover USDC and USDT.
5. **100 synthetic scenario wallets gave 100 expected verdicts.**
   25 scenarios, 4 wallets each, trusted pass, lookalike block, fake
   token, new recipient caution, scan findings, and more, honestly
   labelled synthetic, not real users. See
   [the feedback run](#feedback-100-wallet-scenario-run-17-dec-2026).
6. **The friction is documented, not hidden.** Planted dust blocks with
   no expiry, USDT still cautions on holder concentration, and a real
   send through the app interface has not been exercised with real
   funds yet. See [Current limits](#current-limits-and-support).

### Every sponsor feature it uses

| Feature | What Safe Send does with it | Where |
|---|---|---|
| CoinGecko `GET /coins/list?include_platform=true` | Canonical Solana mint map, the real USDC and USDT list, cached 24 hours | `apps/api/src/coingecko.ts` |
| CoinGecko `GET /coins/solana/contract/{mint}` | Whether a mint is a listed coin at all | `apps/api/src/coingecko.ts` |
| CoinGecko onchain token price | Payment value in plain money, dust recognition | `apps/api/src/coingecko.ts` |
| CoinGecko `GET /simple/token_price/solana` | Value in USD, EUR, GBP, and NGN | `apps/api/src/coingecko.ts` |
| CoinGecko token info and pools | Name, symbol, mint and freeze authority, holders, liquidity for the risk check | `apps/api/src/coingecko.ts`, `packages/core/src/checks.ts` |
| Solana `getSignaturesForAddress`, `getTransaction` | Real payment history, trusted contacts, planted dust | `apps/api/src/solana.ts` |
| Solana `getTokenAccountsByOwner` | Balances and fake tokens held, for the scan | `apps/api/src/solana.ts` |
| Solana `transferChecked`, simulation, ATA creation | The send itself, simulated with fee and rent shown before signing | `apps/web/src/lib/send.ts` |
| Wallet Adapter, Phantom and Solflare | Connect and sign, nothing more | `apps/web/src/pages/CheckPage.tsx` |

Full endpoint and Solana tables are in
[How CoinGecko is used](#how-coingecko-is-used) and
[How Solana is used](#how-solana-is-used).

### Measured

| What | Measured |
|---|---|
| Lookalike check, owner Me, 1 USDT, live | **Block**, C1 fail, C2 fail, planted dust 4 seconds after the real payment |
| Ada's Shop check, owner Me, real USDC, live | **Pass**, all six checks green |
| Demo payment and dust, Solana mainnet | 1 USDT paid, 0.000001 USDT dust planted **4 seconds** later, signatures in [Real demo proof](#real-demo-proof) |
| Synthetic scenario wallets, 17 Dec 2026 | **100 of 100** expected verdicts, 25 scenarios, no core bugs found |
| Tests | **91 passing**, 56 core, 13 API, 22 web, clean web build |
| Demo wallet balances at recording | Me 0.05 USDT and 0.00848105 SOL, Ada's Shop 1 USDT and 0.009995 SOL, priced by CoinGecko in the scan |
| Demo video | **2:32**, real block and clean pass, no demo fixture shown |

### Check it yourself in 90 seconds

1. Open [safesend.verdiktlabs.site](https://safesend.verdiktlabs.site),
   scan Me `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA`. Expect
   CoinGecko-priced balances, 1 lookalike, Ada's Shop the only trusted
   contact.
2. Click **Check a payment from this wallet**, check the lookalike
   `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf` with USDT, amount 1.
   Expect **block**.
3. Check Ada's Shop `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf`
   with USDC, amount 1. Expect **pass**.
4. No keys needed from a terminal:
   `curl https://safesend.verdiktlabs.site/api/health` should show
   CoinGecko on and demo off, and
   `node scripts/feedback-100-wallets.mjs` re-runs the 100 scenarios.

### For the judges

| Judged on | Where to see it |
|---|---|
| Usefulness, a problem real users have | Address poisoning and fake tokens, [Why Safe Send](#why-safe-send), the real planted-dust case in [Real demo proof](#real-demo-proof) |
| CoinGecko data at work | Token identity, value, and risk decide verdicts, [How CoinGecko is used](#how-coingecko-is-used), real USDC pass and fake USDC block |
| Solana integration | Mainnet history, token accounts, `transferChecked`, simulation, [How Solana is used](#how-solana-is-used) |
| Execution | Live app, 91 tests, 100 of 100 scenarios, [Tests and verification](#tests-and-verification) |
| Design and demo | No-wallet judge path above, [demo video](https://youtu.be/3YdDuAhFE8s), screenshots in [Product tour](#product-tour) |
| Honesty | Synthetic wallets labelled, in-app real send not yet exercised, friction documented in [Current limits](#current-limits-and-support) |

## Try it

| Link | What it is | Status |
|---|---|---|
| [safesend.verdiktlabs.site](https://safesend.verdiktlabs.site) | The live app: Check, Scan wallet, and Contacts | Live, verified 11 Dec 2026, health shows CoinGecko on, demo off |
| [Demo video](https://youtu.be/3YdDuAhFE8s) | 2:32, using the real demo wallets below, real block and clean pass | Live on YouTube, recorded 12 Dec 2026, script in [`docs/VIDEO_SCRIPT.md`](docs/VIDEO_SCRIPT.md) |
| [Demo runbook](docs/DEMO.md) | The real poisoning case, step by step, with every signature | Done, block verified on 11 Dec 2026 |
| [Deployment guide](docs/DEPLOY.md) | Vercel, environment variables, domain, and post-deploy checks | Done, deployed and verified live on 11 Dec 2026 |

> The live app is real and verified, and the demo video is live at
> [youtu.be/3YdDuAhFE8s](https://youtu.be/3YdDuAhFE8s). Everything on this page,
> including the demo wallets, the transactions, and the block, is real and
> can be checked on Solscan today.

The fastest judge path needs no wallet and no install. The CoinGecko key
is configured on the server, and this path was verified live on
11 Dec 2026:

1. Open **Scan wallet** and paste the demo **Me** address,
   `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA`, then click **Scan**. It
   is read only. You should see balances priced by CoinGecko, one
   lookalike address pretending to be Ada's Shop, and Ada's Shop listed
   under people Me has paid.
2. Click **Check a payment from this wallet**. The Check page opens with
   "Checking as `CgTc…GJA` (read only)", so the checks compare against
   Me's payment history with no wallet connected and nothing signable.
   Paste the lookalike address,
   `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf`, choose USDT, enter
   amount 1, and run the checks. You should see a **block**, C1 and C2
   fail, with the whole-address comparison and the planted dust evidence.
   The optional "Check as wallet (read only)" field on the Check page
   does the same thing if you start there.
3. Check Ada's Shop instead, `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf`,
   for example 0.05 USDC. On 11 Dec 2026 that path is a caution only
   because Ada's Shop is less than a day old; the address, dust, token,
   value, and token-risk checks pass, and it becomes a clean pass after
   12 Dec 08:46 WAT. With USDT it stays a caution because CoinGecko
   reports the top 10 holders own about 61 percent, which C6 still
   warns on. Issuer mint and freeze authority for USDC and USDT are
   shown as expected issuer control, not a warning. Nothing is sent
   until a wallet approves it.

The app also has a **Try the demo** button. It uses a clearly labelled
fixture, and the screens say "Demo data, not a real poisoning case". No
fixture result is ever presented as a real check. The demo addresses in
this README are real mainnet wallets with real transactions.

## At a glance

| | |
|---|---|
| Product | A check-before-you-send screen for Solana wallets |
| Problem | Address poisoning and fake tokens planted in wallet history |
| Who it is for | Anyone who copies a recipient address from their history, especially people paying shops, friends, and suppliers in stablecoins |
| Core check | The whole recipient address, compared character by character with people you have actually paid, plus your saved contacts |
| Token check | The token mint, matched against CoinGecko's canonical Solana mint, price, liquidity, and holder data |
| Verdict | Pass, caution, or block, from six named checks, C1 to C6, each with plain-language evidence |
| Sending | On a pass, the app builds the transfer, simulates it, shows amount, value, recipient, rent, and fee, then your wallet signs |
| Custody | None. Safe Send never holds funds, never asks for a seed phrase, and cannot move money on its own |
| Chain | Solana mainnet-beta, because the CoinGecko token data and the poisoning history are mainnet data |
| Data | CoinGecko Pro API for token identity, price, liquidity, and risk; Solana RPC for wallet history |
| Proof | A real lookalike planted real dust 4 seconds after a real 1 USDT payment, and Safe Send blocks it, see [the demo proof](#real-demo-proof) |
| Tests | 91 passing: 56 core, 13 API, 22 web, plus a clean web build |
| Hosting | Vercel, at `safesend.verdiktlabs.site`, live and verified 11 Dec 2026 |
| Hackathon | Long Tail, CoinGecko API and Superteam on Solana, Consumer Apps track, team Verdikt Labs, submissions close 15 Dec 2026, 23:59 UTC |

## Why Safe Send

### 1. Address poisoning

A scammer creates an address that starts and ends like one you have paid,
then sends you a tiny "dust" transfer so the lookalike appears in your
history. Later, when you copy an address from that history, you can copy
the wrong one and send real money to the scammer.

Bitquery counted about 4.5 million Solana wallets targeted by lookalike
addresses over 11 months, 4,497,798 wallets from 30 Oct 2025 to 7 Oct
2026. In one reported case, a $10 test payment was followed by 30,749.80
USDT sent to the lookalike. The 4.5 million figure is wallets targeted,
not wallets that lost money: 1,104 wallets paid a lookalike, totalling
$940,106. Source: Bitquery, 9 Oct 2026.

### 2. Fake tokens

Tokens named "USDC", "USDT", or "JUP Rewards" are airdropped to wallets.
They often have no price and no liquidity, and they can point to drainer
"claim" sites. The name looks right, the mint is wrong, and a wallet list
does not always make that obvious.

### 3. Shortened addresses hide the difference

Wallets show shortened addresses such as `9fQe…Vx4P`. That is exactly the
part a lookalike copies, the start and the end, while the middle, the part
that differs, is hidden. Safe Send's logo says the same thing in a picture:
two address bars whose ends match, with the middle highlighted. Check the
middle, not just the ends.

Safe Send answers all three problems in one screen, before signing: every
character of the address, compared with people you have paid before; the
token is the real one, matched against CoinGecko's verified token data;
and the value in plain money, so you see exactly what you are sending.

## Product tour

The first screenshots below were taken from the local app in demo mode, so
the addresses and amounts in them are the labelled fixture, not the real
demo wallets. They show the real screens, copy, and layout. Two live
screenshots were taken on 11 Dec 2026 against the deployed app and its live
API: a scan of the real demo Me wallet showing the real lookalike and
Ada's Shop as the only trusted contact, and a check of Ada's Shop for
0.05 USDT showing the caution result described above, with no wallet
connected, so the history-comparison check warns instead of passing.
Those two live images are embedded below, after the demo-mode tour.
The real demo proof is also in the
transactions and addresses further down this page.

### Check before you send

![Check screen, with the recipient, token, and amount form](docs/screenshots/01-home.png)

*The home screen. Paste the recipient, choose the token and amount, and
run the checks. With a wallet connected it also shows your balance for
the selected token and your SOL for fees, and warns before signing if
the amount is more than you have. Nothing is sent until you approve it
in your wallet.*

### Blocked: this looks like a copied address

![Blocked screen, with the whole-address comparison and the evidence list](docs/screenshots/02-blocked.png)

*The block. A plain stop banner, the whole address compared side by side
with the middle highlighted, and one evidence row per check, including
the planted dust and when it arrived after the real payment.*

### Scan wallet

![Wallet scan screen, with lookalikes, fake tokens, and trusted contacts](docs/screenshots/03-scan.png)

*The scan. Read-only, and it works on any Solana address with no wallet
connected. It lists the tokens in the wallet with balances and CoinGecko
dollar values where priced, lookalike addresses in the history, tokens
pretending to be real, and the people that wallet has actually paid.*

### Contacts

![Contacts screen, empty state](docs/screenshots/04-contacts.png)

*Contacts. Saved names and addresses, stored in the browser, with import
and export. An imported address that looks like an existing contact is
flagged, not silently saved.*

### On a phone

| Home, 375px | Contacts, 375px |
|---|---|
| ![Mobile home screen at 375 pixels wide](docs/screenshots/05-mobile-home.png) | ![Mobile contacts screen at 375 pixels wide](docs/screenshots/06-mobile-contacts.png) |

*The same screens at phone width. The header wraps, the form stacks, and
full addresses stay readable, because a shortened address is the problem
this product exists to solve.*

### Live scan and caution path, 11 Dec 2026

![Live wallet scan of the demo Me address, showing one lookalike and one trusted contact](docs/screenshots/07-live-scan.png)

*Live scan, 11 Dec 2026. The real demo Me wallet, one real lookalike
pretending to be Ada's Shop, and Ada's Shop as the only trusted contact.*

![Live check of Ada's Shop for 0.05 USDT, showing the caution result and warnings](docs/screenshots/08-caution-ada.png)

*Live caution path, 11 Dec 2026. Checking Ada's Shop for 0.05 USDT with
no wallet connected: token and value verified by CoinGecko, with
recipient-age and token-risk warnings. With owner history, the address
and dust checks pass; it is a caution today, not a pure pass.*

![Live scan showing tokens in the demo Me wallet with balances and dollar values](docs/screenshots/09-balances.png)

*Balances, 11 Dec 2026. Tokens in this wallet, SOL and USDT amounts
with CoinGecko dollar values, alongside the lookalike and trusted
contact. The Check page shows the same balances for a connected wallet.*

![Live judge path block, checking the lookalike as the demo Me wallet, read only](docs/screenshots/10-judge-path-block.png)

*Judge path, 11 Dec 2026. Scan Me, tap "Check a payment from this
wallet", check the lookalike: a real block, no wallet connected, with
the whole-address comparison and planted-dust evidence.*

## What each part delivers

| Part | What the user does | What Safe Send delivers |
|---|---|---|
| Check | Pastes a recipient, chooses a token and an amount, runs the checks | Your SOL and selected-token balance when a wallet is connected, a clear warning and no signing when the amount is more than you have, six checks, C1 to C6, a pass, caution, or block verdict, the whole-address comparison, and plain-language evidence for every check |
| Scan wallet | Pastes any Solana address, or connects a wallet and scans it | Tokens in this wallet with balances and CoinGecko dollar values where priced, lookalike addresses in the last 90 days of history, fake tokens held, and trusted contacts derived from real payments, all read only |
| Contacts | Saves names and addresses, imports or exports a list | A trusted set for the checks, with lookalike warnings on add and on import, stored only in the browser |
| Send | Approves in their own wallet, only after a pass or a caution | A simulated `transferChecked` for tokens, or a plain SOL transfer, with rent and fee shown before signing, then the signature and a Solscan link |
| Blocked path | Reads why it stopped | Send to the trusted address instead, cancel, or report, plus one small deliberate override that asks for the first 6 and last 6 characters |
| Demo | Clicks Try the demo, or scans the real demo Me address | A labelled fixture for the screens with no key, and a real mainnet poisoning case for the proof |


## How it works

1. **You paste the recipient.** Safe Send keeps the whole address, never
   just the shortened form, and reads the token and amount you entered.
2. **It builds your trusted set.** From Solana RPC history, the addresses
   you have sent a non-dust amount to, plus the contacts saved in your
   browser. Dust recipients do not become trusted.
3. **It reads the history.** Signatures and parsed transactions for the
   wallet and its token accounts, so incoming dust sent to a token account
   is not missed. The window is the last 90 days, up to 1,000 signatures,
   with at most 50 transactions parsed per check or scan.
4. **It asks CoinGecko about the token.** The canonical Solana mint for
   the coin, whether this mint is listed, the price in USD and other
   currencies, liquidity, mint and freeze authority, and holder
   concentration.
5. **Six checks run, and the verdict follows.** Any fail is a block, any
   warning with no fail is a caution, and all pass is a pass. If the
   history cannot be read, the history checks warn instead of passing.
   Safe Send never fabricates a pass.
6. **Only then can you sign.** On a pass or a caution, the app builds the
   transfer, creates the recipient token account if one is needed and
   shows its rent, simulates the transaction, and shows the amount, the
   value, the recipient, and the estimated fee. Your wallet signs. Safe
   Send never holds the funds.

```mermaid
flowchart TD
    A[Paste recipient, token, amount] --> B[Read wallet history over Solana RPC]
    A --> C[Ask CoinGecko about the token]
    B --> D[Trusted set: people you paid, plus saved contacts]
    D --> E[Six checks, C1 to C6]
    C --> E
    E --> F{Verdict}
    F -->|Block| G[Stop banner, whole-address comparison, evidence]
    G --> H[Send to the trusted address instead, cancel, or report]
    F -->|Caution| I[Warnings shown, send stays available]
    F -->|Pass| J[Build transfer, simulate, show rent and fee]
    I --> J
    J --> K[Your wallet signs]
    K --> L[Signature and Solscan link]
```

## The six checks

| Check | Question it answers | Fails or warns when | Source |
|---|---|---|---|
| C1, lookalike address | Does this address copy one you trust? | Fail on a strong start and end match, including 3 plus 2 with planted dust. Warn on a weaker match | Solana history, contacts |
| C2, planted dust | Did this address plant itself in your history? | Fail when it sent you under $0.01, or a zero-amount transfer, with the timing after your real payment shown | Solana history, CoinGecko price |
| C3, real token | Is this mint the real coin? | Fail when the name or symbol matches a known coin but the mint is not the canonical mint. Warn on an unknown mint with no price or pools | CoinGecko |
| C4, recipient activity | Has this address ever received a real payment? | Warn when it never has, or when it is under 24 hours old. Fail on a dust-spray pattern | Solana history |
| C5, value | What is this worth, in plain money? | Warn when more than $1,000 goes to a first-time recipient | CoinGecko price |
| C6, token risk | Is this token risky to hold or accept? | Warn on mint or freeze authority still set, liquidity under $10,000, or top 10 holders above 50 percent. Curated issuer stablecoins (USDC, USDT, PYUSD, EURC) show mint and freeze as expected issuer control instead of a warning; liquidity and holder checks still warn | CoinGecko |

The verdict is simple on purpose, so it can be explained in one line on
the screen: any fail blocks, any warning cautions, and everything passing
passes.

## Rules, thresholds, and limits

| Rule | Value in this build | Why |
|---|---|---|
| Dust | Under $0.01, or a zero-amount transfer | Dust is how a lookalike plants itself, and dust must never create trust |
| C1 fail | Prefix 4 and suffix 4, or prefix 3 and suffix 3, or prefix 3 and suffix 2 plus planted dust | The demo lookalike is 3 plus 2, and it only fails because the dust is real evidence, not as a demo exception |
| C1 warn | Prefix only 5, or 3 plus 2 with no planted dust | A similar start is worth a warning, not a block on its own |
| Large amount | More than $1,000 to a first-time recipient warns | A first payment that large deserves a second look |
| Low liquidity | Under $10,000 warns in C6 | A token nobody can sell is a risk, even if the name is right |
| Holder concentration | Top 10 holders above 50 percent warns in C6 | A few wallets controlling the token is a risk |
| History window | Last 90 days, up to 1,000 signatures, at most 50 transactions parsed | Enough for the demo and for recent poisoning, inside public RPC limits |
| Trusted contact | You sent them a non-dust amount, or you saved them | Trust comes from your own payments and your own list, not from incoming dust |
| Override | On a block, type the first 6 and last 6 characters to send anyway | Deliberate and slow, never one tap, and never offered in the main flow |

Known limits, stated plainly:

- A lookalike that matches fewer characters, or that planted dust more
  than 90 days ago, or more than 50 transactions back, can fall outside
  the window the check reads.
- SOL transfers carry no dollar value in the history data, so the dust
  filter does not apply to them. That is why the demo lookalike was funded
  with SOL from Ada's Shop and never from Me: SOL from Me would have made
  the lookalike a trusted contact and turned the block into a pass.
- The recipient-activity check counts any non-zero incoming transfer as a
  received payment, so dust can make C4 pass on a dust-funded address.
  The demo still blocks, because C1 and C2 fail.
- Scan results are cached in memory only, 60 seconds for checks and 5
  minutes for scans. A durable scan store was deferred, and that is
  recorded in [`docs/DECISIONS.md`](docs/DECISIONS.md).
- Without a CoinGecko key on the server, live checks return a plain 503
  and only the labelled demo fixture works. The app says so instead of
  guessing.

## What is public, what is private, and what never leaves the server

| Data | Where it lives | Who can see it |
|---|---|---|
| Wallet history, token mints, transaction signatures | Solana mainnet-beta | Anyone, it is public chain data, and the demo proof links to it on Solscan |
| Token identity, price, liquidity, holder data | CoinGecko Pro API | Shown in the app with CoinGecko attribution, scores and verdicts are computed by Safe Send |
| Saved contacts, theme choice, recent checks | Your browser only | Only you, on that device, with import and export under your control |
| CoinGecko API key | Server environment only, local `.env` or Vercel environment variables | Nobody in the browser, never in the repo, never in the frontend bundle |
| Your private keys and seed phrase | Your wallet only | Nobody else. Safe Send never asks for them and cannot sign for you |
| Demo burner keypairs | Outside this repo, in a locked folder on the builder machine | Never committed, never uploaded, never shared. Only the public addresses are in this README |

## Real demo proof

This is a real poisoning case, built between burner wallets the team
controls, with real money, on Solana mainnet-beta. No dust was ever sent
to anyone else's wallet.

- **Me** paid **Ada's Shop** 1 USDT, a real payment that makes Ada's Shop
  a trusted contact.
- A **lookalike** of Ada's Shop, same first 3 and last 2 characters,
  `3zg` and `gf`, planted 0.000001 USDT dust back to Me **4 seconds**
  after that payment.
- Safe Send's checks, run against the live onchain history, return a
  **block**: C1 fails on the 3 plus 2 match with planted dust, C2 fails
  on the planted dust, and the wallet scan finds the lookalike pretending
  to be Ada's Shop, with Ada's Shop as the only trusted contact.

| Wallet | Address | Role |
|---|---|---|
| Me | `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA` | Paste into **Scan wallet**, read only, no wallet needed |
| Ada's Shop | `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf` | The shop Me paid 1 USDT |
| Lookalike, do not pay | `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf` | Paste into **Check**, expect a block |

| Transaction, 11 Dec 2026, West Africa Time | Signature |
|---|---|
| 08:44:45, Ada's Shop to lookalike, 0.01 SOL for fees, never from Me | [2YRsB4k3…SLs2RG](https://solscan.io/tx/2YRsB4k3P2aCQvxSBabGpwwLxuMhW4tPaiTtDBksSmP4uQqVSMZbM6zsLsgUsPwobrZEFN77Wx8Kfmnd42SLs2RG) |
| 08:46:02, Me to Ada's Shop, 1 USDT | [48hTF1pM…e1y5MD](https://solscan.io/tx/48hTF1pMyHQGhqhWf39MkHRcz9oXovBocpPSV4g1Jn48gKJvAf2e8HfXMStxuUate3Avp8bk5M8fjqithmE1y5MD) |
| 08:46:03, Me to lookalike, 0.000001 USDT dust | [wjQ8SPRi…gs3sp6](https://solscan.io/tx/wjQ8SPRiemL4Kbj3TNi5Nv7aAb7yXnBr379PEhmmiWSG68fcY4ssCfs4x61UioNEspfi5fiAX2S2Zk6hwgs3sp6) |
| 08:46:06, lookalike to Me, 0.000001 USDT dust back, 4 seconds after the payment | [46eUBDaN…8qqFq](https://solscan.io/tx/46eUBDaNaNXASdxjuoPyuUyffJXFtLKBfWdtdRM5nh2PyCmYRhjovVcpnAh2PUNMTGzUGzJS3xadwC1uiKy8qqFq) |

Final balances after the demo sends, verified onchain: Me held 0.05 USDT
and 0.00848105 SOL, Ada's Shop held 1 USDT and 0.009995 SOL, and the
lookalike held 0 USDT and 0.009995 SOL. The full runbook, including the
funding trap and how the lookalike was made, is in
[`docs/DEMO.md`](docs/DEMO.md).

One honest note on the send path: the demo transactions above are real
mainnet sends from the demo burner wallets, and the app's send flow is
covered by unit tests and a read-only mainnet simulation. A real send
through the app interface itself has not been exercised with real funds
yet, and this README says so plainly rather than claim it.


## How CoinGecko is used

CoinGecko data is core to the product, not decoration. It decides whether
a token is the real one, what the payment is worth, and whether the token
itself is risky. The Pro API base is `https://pro-api.coingecko.com/api/v3`,
and the key is sent by the server as the `x-cg-pro-api-key` header. The
key never reaches the browser.

| Endpoint | What it powers in Safe Send |
|---|---|
| `GET /coins/list?include_platform=true` | The canonical Solana mint map for well-known coins, the "real USDC" and "real USDT" list, cached for 24 hours |
| `GET /coins/solana/contract/{mint}` | Whether this mint is a listed coin at all, a 404 means not listed |
| `GET /onchain/simple/networks/solana/token_price/{mints}` | The price of a mint in USD, used for the value check and to recognise dust |
| `GET /simple/token_price/solana` | The price in other currencies, USD, EUR, GBP, and NGN, for the plain-money value |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Token name and symbol, GT score, mint and freeze authority, and holder distribution for the risk check |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Liquidity, summed across the top pools, for the risk check |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | Holder concentration on the Analyst plan, with the token-info top-10 share as the fallback |

Token prices and data by CoinGecko. Scores and verdicts shown in the app
are computed by Safe Send, not by CoinGecko, and the app credits CoinGecko
in the footer and next to price and verdict evidence.

What was verified, and when: the endpoint shapes were checked against the
CoinGecko documentation on 10 Dec 2026, including that token info returns
mint and freeze authority, so no separate mint-account read is needed for
the risk check. The claimed Analyst key was then verified live through a
secure connector, the ping answered, the coin list returned 20,952 coins,
and the USDC Solana mint matched. The key itself is not in this repo, and
the local `.env` file still does not exist, see
[Run locally](#run-locally).

## How Solana is used

| Solana piece | How Safe Send uses it |
|---|---|
| Wallet adapter | Connect Phantom or Solflare, read the connected address, and ask the wallet to sign, nothing more |
| `getSignaturesForAddress` and `getTransaction` | Read wallet and token-account history in parsed form, to build the trusted set and find planted dust |
| `getTokenAccountsByOwner` | Find the token accounts a wallet holds, including fake tokens, for the scan |
| `getAccountInfo` | Resolve counterpart token accounts and read mint details when needed |
| `transferChecked` | Send SPL tokens with the mint and decimals checked in the instruction itself |
| Plain SOL transfer | Send native SOL, where there is no mint to check |
| Associated token account creation | Create the recipient token account when it does not exist yet, with its rent shown before signing |
| Simulation | Simulate the exact transaction before signing, and show the estimated fee from that simulation |
| Solscan links | Link every demo transaction and every completed send to its public proof |

All of it runs on Solana mainnet-beta. There is no Safe Send program or
smart contract to trust, audit, or upgrade. The app reads public history,
checks it, builds a standard transfer, and your wallet signs it. That is
deliberate: a safety tool should not ask you to trust new custody code
with your money.

### Network and token reference

| Item | Value |
|---|---|
| Network | Solana mainnet-beta |
| USDT mint used in the demo | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB`, 6 decimals |
| USDC mint, for reference | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, 6 decimals |
| Wrapped SOL mint, used to identify SOL in the token list | `So11111111111111111111111111111111111111112` |
| Safe Send program or contract | None, by design, see above |
| Demo wallets | Burner wallets created for the demo, public addresses in [Real demo proof](#real-demo-proof), keys outside this repo |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        WEB[React web app<br/>Check, Scan wallet, Contacts]
        WALLET[Phantom or Solflare<br/>signs, holds the keys]
        LOCAL[Browser storage<br/>contacts, theme, recent checks]
    end
    subgraph Server
        API[Hono API<br/>validation, rate limit, cache]
        CORE[Core checks package<br/>C1 to C6, verdict, scan]
    end
    CG[CoinGecko Pro API<br/>canonical mints, price, liquidity, risk]
    RPC[Solana RPC<br/>history, token accounts, simulation]
    WEB -->|POST /api/check, POST /api/scan, GET /api/token| API
    API --> CORE
    API -->|x-cg-pro-api-key, server only| CG
    API --> RPC
    WEB --> WALLET
    WEB --> LOCAL
    WEB -->|build, simulate, then sign| RPC
```

| Process | Responsibility | What it must never do |
|---|---|---|
| Web app, `apps/web` | Screens, forms, evidence display, contacts, building and simulating the transfer | Hold a CoinGecko key, hold funds, sign without the wallet |
| API, `apps/api` | Validate input, rate limit, cache, call CoinGecko and Solana RPC, run the checks | Return a fabricated pass, leak the key, accept an unvalidated address |
| Core, `packages/core` | Address comparison, canonical-mint matching, checks C1 to C6, verdict, scan aggregation, all as pure tested functions | Touch the network, read the clock for a verdict, know about the demo |
| Vercel serverless entry, `api/[...path].ts` | Route every `/api/*` request to the same Hono app in production | Diverge from the local API behaviour |
| Your wallet | Hold the keys, show the final confirmation, sign | Nothing, it is the final authority, and Safe Send is built around that |

### API routes

| Route | Input | Output |
|---|---|---|
| `GET /api/health` | None | Whether the API is up, whether a CoinGecko key is configured, and whether it is in demo mode |
| `POST /api/check` | Recipient, mint, amount, owner or contacts, currency | The six checks with evidence, the verdict, the lookalike comparison, and the value |
| `POST /api/scan` | A Solana address | Lookalikes, fake tokens with risk flags, and trusted contacts from that wallet's history |
| `GET /api/token` | A mint | Token identity, price, liquidity, and risk flags for that mint |

Every route validates its input, is rate limited per address, and caches
briefly in memory. With `demo=true`, check and scan return the labelled
fixture instead of live data. Without a CoinGecko key on the server, live
routes return a plain 503 that says what is missing.

## Technology and repository layout

| Layer | Technology |
|---|---|
| Web | React 19, Vite, Tailwind CSS, Manrope for interface text, IBM Plex Mono for addresses and signatures |
| Wallet | Solana wallet adapter, Phantom and Solflare, `@solana/web3.js`, `@solana/spl-token` |
| API | Node, Hono, Zod validation, in-memory LRU cache, per-address rate limiting |
| Core | TypeScript, strict, no network, Vitest |
| Data | CoinGecko Pro API, Solana mainnet-beta RPC |
| Hosting | Vercel, static web build plus a serverless API entry, custom domain `safesend.verdiktlabs.site` |
| Tests | Vitest across core, API, and web, 91 tests |

```text
safe-send/
  README.md                  this file
  LICENSE                    MIT
  vercel.json                Vercel build and output settings
  api/
    [...path].ts             serverless entry, routes /api/* to the Hono app
  apps/
    web/                     React app: Check, Scan wallet, Contacts
      public/                logo mark, dark mark, favicon
      src/
        pages/               CheckPage, ScanPage, ContactsPage
        components/          address comparison, check list
        lib/                 API client, contacts, send flow, theme, store
    api/                     Hono API: check, scan, token, health
      src/                   app, CoinGecko client, Solana RPC client,
                             cache, demo fixture, verify script, tests
  packages/
    core/                    pure checks, no network
      src/                   address, canonical mints, checks C1 to C6,
                             types and verdict, tests
  docs/
    assets/                  logo.svg, logo-dark.svg, logo.png,
                             logo-dark.png, social-preview.png
    screenshots/             product tour images, demo-mode fixture shots
    DEMO.md                  real demo runbook, addresses, signatures
    DECISIONS.md             what was verified, what changed, what is unknown
    DEPLOY.md                Vercel, environment variables, domain, checks
    PROGRESS.md              milestone by milestone build log
    VIDEO_SCRIPT.md          demo video script and shot list
    SUBMISSION_DRAFT.md      hackathon submission draft
  .env.example               placeholder names only, never a real key
```

The logo in `docs/assets/` is the same Twin check mark the app uses: two
address bars whose ends match, with the middle segment highlighted in
green. `logo.svg` and `logo.png` are for light backgrounds,
`logo-dark.svg` and `logo-dark.png` are for dark backgrounds, and
`social-preview.png` at 1280 by 640 is the image to upload as the GitHub
repository social preview, in the repository Settings, after the repo is
created. GitHub does not read a social preview image from the README, so
that one upload is a manual step, recorded here so it is not forgotten.


## Run locally

### Prerequisites

- Node 20 or newer, with npm. The repo is an npm workspaces monorepo.
- A CoinGecko Pro API key for live checks. Without one, the app still
  runs, the labelled demo fixture works, and live routes return a plain
  503 that says the key is missing.
- A Solana mainnet RPC URL. The public RPC in `.env.example` works for a
  first run, and a dedicated RPC such as Helius is better under load,
  because the public RPC rate limits some calls.
- Phantom or Solflare in the browser, only if you want to connect a
  wallet and try the signing flow. Scanning and checking an address need
  no wallet.

### Configuration

Copy the example file, then set your own values in `.env`. That file is
gitignored, and a real key must never be committed, pasted into the
frontend, or shared in chat.

```sh
cp .env.example .env
```

| Variable | Required | What it does |
|---|---|---|
| `COINGECKO_API_KEY` | Yes, for live checks | CoinGecko Pro API key, sent by the server as the `x-cg-pro-api-key` header |
| `SOLANA_RPC_URL` | No | Solana mainnet RPC URL, falls back to `https://api.mainnet-beta.solana.com` |
| `PORT` | No, local only | Local API port, defaults to 8787, not needed on Vercel |
| `ALLOWED_ORIGIN` | No | CORS origin for the API, for example `http://localhost:5173` locally, or the live domain in production |

One honest status note: in the builder's workspace, the local `.env`
file still does not exist. The CoinGecko key is held in a secure vault
and was verified live through that connector, but the vault does not
reveal the stored key, so it cannot be copied into `.env` or into Vercel.
The key owner pastes it himself, once, into local `.env` for local live
checks, and into the Vercel environment variables for the live app.

### Start

```sh
npm install
npm run dev:api        # API on http://localhost:8787
npm run dev:web        # web app on http://localhost:5173, proxies /api to the API
```

Then open the web app, click **Try the demo** to see the blocked screen
with no key, or, with a key configured, scan the demo Me address and check
the lookalike address from [Real demo proof](#real-demo-proof).

### Verify the APIs

```sh
npm run verify:apis
```

This checks that the Solana RPC answers, and, when a CoinGecko key is set,
that CoinGecko answers, that the coin list loads, and that the USDC Solana
mint matches the expected mint. It reports what is set and what was
skipped, and it never prints a key.

## Tests and verification

```sh
npm test               # 91 tests: 56 core, 13 API, 22 web
npm run build          # core, API, and web builds
```

| Suite | Count | What it covers |
|---|---|---|
| Core, `packages/core` | 56 | Address comparison and highlighting, canonical-mint matching including duplicate-symbol bridged variants, checks C1 to C6 including the 3 plus 2 demo case, issuer-stablecoin risk flags, recipient age from a supplied clock, wallet scan aggregation |
| API, `apps/api` | 13 | Health, check validation, the demo block, the demo scan, token route without a key, unknown routes, history-reader regression tests, and a mocked CoinGecko duplicate-symbol list proving real USDC is not blocked |
| Web, `apps/web` | 22 | Balance formatting and insufficient-balance logic, send amount conversion with no float error, token-account creation and rent, refusal when the payer holds no such token, the SOL path, simulation pass and refusal, contacts import parsing |

Verification beyond the test suite, in the order it happened:

- CoinGecko endpoint shapes were checked against the documentation, and
  the claimed Analyst key was verified live, ping, coin list, and mint
  match, through a secure connector. The key is not in this repo.
- The send flow was proved read only against mainnet RPC: a real SOL
  transfer was built, simulated with a 5,000 lamport fee estimate, and
  refused as expected for an unfunded payer. Nothing was signed or sent
  in that proof.
- The demo transactions were then sent for real from the burner wallets
  and confirmed finalized on mainnet-beta, with every signature in
  [Real demo proof](#real-demo-proof).
- Verifying the block from live history found and fixed two real bugs: a
  non-existent RPC method name that silently dropped token transfers, and
  incoming dust to a token account being missed. Regression tests now
  cover both, and the block verifies with the fixed reader.
- The web build passes, with one expected chunk-size warning for the
  wallet adapter bundle. The mobile layout was verified at 375 pixels,
  where a header overflow was found and fixed.

Verified live on 11 Dec 2026: the deployed site at
`safesend.verdiktlabs.site`, health with CoinGecko on and demo off, a scan
of the demo Me wallet finding the lookalike, a block on the lookalike
check, and a caution on the Ada's Shop check. What is not verified yet,
said plainly: a real send through the app interface with real funds. That
is not claimed as done in this README.

## Feedback: 100-wallet scenario run, 17 Dec 2026

After submission, we ran a wider feedback pass: **100 distinct generated
Solana addresses used as synthetic scenario wallets**, 25 scenarios with
4 wallets each, every wallet given a constructed payment history and run
through the real SafeSend core checks. Honest labelling, plainly: these
are not 100 real users and not funded mainnet wallets, and no funds
moved. Funding 100 mainnet wallets to fake history would prove less than
it claims. The real mainnet proof remains the Me, Ada's Shop, and
lookalike demo in [Real demo proof](#real-demo-proof). What this run
does prove is that the check logic gives the expected verdict across a
much wider spread of histories than the one demo case, including the
edges a judge or a scammer would probe.

Result: **100 of 100 wallets gave the expected verdict.** No bugs were
found in core logic, and no app code, thresholds, or demo wallets were
changed for this run. The existing suite still passes, 91 tests.

| Scenario | Wallets | Expected | Actual | As expected |
|---|---:|---|---|---:|
| trusted-recipient-clean-pass | 4 | pass | pass x4 | 4/4 |
| saved-contact-clean-pass | 4 | pass | pass x4 | 4/4 |
| lookalike-4plus4-with-dust-block | 4 | block | block x4 | 4/4 |
| lookalike-3plus3-no-dust-block | 4 | block | block x4 | 4/4 |
| lookalike-3plus2-with-dust-block | 4 | block | block x4 | 4/4 |
| lookalike-3plus2-no-dust-caution | 4 | caution | caution x4 | 4/4 |
| prefix-only-5-caution | 4 | caution | caution x4 | 4/4 |
| planted-dust-seconds-after-payment-block | 4 | block | block x4 | 4/4 |
| planted-dust-minutes-after-payment-block | 4 | block | block x4 | 4/4 |
| planted-dust-hours-after-payment-block | 4 | block | block x4 | 4/4 |
| zero-amount-planted-transfer-block | 4 | block | block x4 | 4/4 |
| fake-token-symbol-impostor-block | 4 | block | block x4 | 4/4 |
| real-usdc-duplicate-symbol-listed-pass | 4 | pass | pass x4 | 4/4 |
| real-usdt-duplicate-symbol-holder-caution | 4 | caution | caution x4 | 4/4 |
| listed-longtail-symbol-collision-pass | 4 | pass | pass x4 | 4/4 |
| new-recipient-under-a-day-caution | 4 | caution | caution x4 | 4/4 |
| recipient-never-received-caution | 4 | caution | caution x4 | 4/4 |
| scam-pattern-only-tiny-sends-block | 4 | block | block x4 | 4/4 |
| old-recipient-first-payment-pass | 4 | pass | pass x4 | 4/4 |
| large-first-payment-caution | 4 | caution | caution x4 | 4/4 |
| empty-history-no-trusted-caution | 4 | caution | caution x4 | 4/4 |
| multiple-trusted-closest-match-block | 4 | block | block x4 | 4/4 |
| risky-nonstable-token-caution | 4 | caution | caution x4 | 4/4 |
| unpriced-unknown-token-caution | 4 | caution | caution x4 | 4/4 |
| scan-lookalike-fake-token-trusted | 4 | scan:1-lookalike-1-fake-1-trusted | scan:1-lookalike-1-fake-1-trusted x4 | 4/4 |

Auxiliary checks, not counted in the 100: 5 of 5 invalid address samples
(empty, too short, non-base58, too long, containing a space) were
rejected by core address validation. Amount-above-balance is web logic,
`isInsufficient` in `apps/web/src/lib/balance.ts`, covered by the web
unit tests rather than this script. A sampled live check against the
deployed site, a handful of calls only, confirmed health with CoinGecko
on and demo off, real USDC passing C3 as "Your token is real USDC", and
a scan of a fresh empty generated wallet returning no lookalikes, no
trusted contacts, and no held tokens. That empty scan reported history
as unavailable rather than empty, a wording friction worth fixing after
judging, since a brand-new wallet has nothing to hide.

Feedback themes from the run, what worked and where the friction is:

- **The block rules hold at every strength.** 4 plus 4, 3 plus 3, and
  the demo's 3 plus 2 with planted dust all block, while 3 plus 2 with
  no dust and prefix-only matches stop at caution. Similarity alone
  never blocks, similarity plus planted history does.
- **Planted dust blocks at any timing.** Seconds, minutes, and hours
  after a real payment, and even a zero-amount planted transfer, all
  fail C2, with the minutes-after-payment shown as evidence. The flip
  side is a real friction: there is no expiry, so one old tiny transfer
  from a recipient, even a legitimate refund or airdrop, blocks that
  recipient until the history window passes. A future version should
  weigh dust age and let the user dismiss a known sender.
- **Real tokens survive duplicate symbols.** Real USDC passes even with
  a bridged USDC listed first, and a listed long-tail token sharing a
  symbol with another listed coin passes. A fake USDC still blocks, and
  the message names the real mint.
- **USDT still cautions, by design.** Real USDT passes the real-token
  check but warns on top-10 holder concentration at about 61 percent,
  so an everyday USDT payment to a trusted shop is a caution, not a
  pass. That is the holder check working as written, and it is also
  alarm-fatigue feedback: issuer stablecoins may deserve the same
  info-line treatment for holder concentration that they already get
  for mint and freeze authority.
- **First payments are graded, not binary.** A new address, an address
  that never received a real payment, and a large first payment each
  caution for a different stated reason, while an old recipient with
  real activity passes and the scam pattern of only tiny sends to many
  wallets blocks.
- **No history means caution, never a silent pass.** With history
  unavailable and no trusted contacts, the verdict is caution and the
  check says it could not compare. An unknown, unpriced token and a
  risky non-stablecoin also caution rather than pass.
- **Scan aggregation picks the right victim.** With several trusted
  contacts, the lookalike is matched to the contact it actually copies,
  and the scan separates lookalikes, fake tokens held, trusted
  contacts, and priced balances.

Limits of this feedback, said plainly: synthetic histories cannot test
RPC behaviour, wallet signing, or how real people read the screens.
Those stay covered by the live demo proof, the API tests, and the
labelled limits elsewhere in this README.

Reproduce it, offline and deterministic, fixed seed and fixed clock:

```sh
npm run build --workspace=@safe-send/core
node scripts/feedback-100-wallets.mjs          # offline, same 100 wallets
node scripts/feedback-100-wallets.mjs --live   # plus sampled live API checks
```

The machine-readable summary is
[`docs/feedback-100-wallets.json`](docs/feedback-100-wallets.json), and
the script is
[`scripts/feedback-100-wallets.mjs`](scripts/feedback-100-wallets.mjs).

## Production deployment

Hosting is Vercel, chosen by the team over a VPS, with the custom domain
`safesend.verdiktlabs.site`. The full steps, including the domain and DNS
record, are in [`docs/DEPLOY.md`](docs/DEPLOY.md). In short:

1. Create the public GitHub repository `vickman787/safe-send`, empty, with
   no README, licence, or gitignore added by GitHub, then push this repo.
   The repository name was approved by the team on 11 Dec 2026, and the
   repository is live at https://github.com/vickman787/safe-send.
2. Upload `docs/assets/social-preview.png` as the repository social
   preview image, in the GitHub repository Settings.
3. Create the Vercel project from the GitHub repo, with the root
   directory at the repo root. Vercel reads `vercel.json`: install with
   `npm install`, build the web workspace, serve `apps/web/dist`, and
   route `/api/*` to the serverless entry.
4. Set the environment variables below in the Vercel project, for
   Production. Never put them in the repo.

   | Variable | Value |
   |---|---|
   | `COINGECKO_API_KEY` | The claimed CoinGecko Analyst Pro key, pasted by the key owner himself |
   | `SOLANA_RPC_URL` | A Solana mainnet RPC URL, a dedicated RPC is recommended, the public RPC is the fallback |
   | `ALLOWED_ORIGIN` | `https://safesend.verdiktlabs.site` |

5. Deploy, check the Vercel preview, then add the custom domain
   `safesend.verdiktlabs.site` and add exactly the DNS record Vercel
   shows, where `verdiktlabs.site` DNS is managed.
6. Verify the live app before submitting:

   ```sh
   curl https://safesend.verdiktlabs.site/api/health
   # expect ok true, coingecko true, demo false

   curl -s https://safesend.verdiktlabs.site/ | grep -i cg-pro
   # expect no output, the key and its header name must not be in the page
   ```

   Then scan the demo Me address, check the lookalike address, and confirm
   the block. That was done on 11 Dec 2026, with the caution screenshot
   from the Ada's Shop path taken the same day.

Without `COINGECKO_API_KEY` on Vercel, the deployed app will load and the
labelled demo fixture will work, but live scan and check calls will return
a plain 503. That would make the judge path fail, so the key step is not
optional for submission.

## Current limits and support

- **Status:** Milestones 0 to 5 are done, the demo is done and verified,
  and Milestone 6 is partly done: the GitHub repository and the Vercel
  deploy are live and verified on 11 Dec 2026, the demo video is live
  on YouTube (12 Dec 2026), and the submission is still to do. Submissions close 15 Dec 2026, 23:59 UTC,
  and the team target is 15 Dec, 18:00 UTC.
- **Live app and video:** the live app is at
  https://safesend.verdiktlabs.site and verified. The demo video
  (2:32, real block and clean pass) is at https://youtu.be/3YdDuAhFE8s.
  The video script is in
  [`docs/VIDEO_SCRIPT.md`](docs/VIDEO_SCRIPT.md) and the submission draft
  is in [`docs/SUBMISSION_DRAFT.md`](docs/SUBMISSION_DRAFT.md).
- **History window:** 90 days, 1,000 signatures, 50 parsed transactions
  per check or scan. Older or busier poisoning can fall outside it.
- **Cache:** in memory only. A restart clears it, and the next check
  simply reads live data again.
- **Public RPC:** rate limits some calls. A dedicated RPC is recommended
  for the deployed app.
- **Name:** "Safe Send" is a working name for the hackathon only.
  "SafeSend" is an existing tax-software company and "Safe" is a major
  crypto-wallet brand. Rename before any public launch beyond the
  hackathon.
- **Safety:** never send dust to anyone else's wallet, that is the scam
  itself. Never paste a private key or seed phrase into Safe Send, into a
  website, or into chat. Safe Send will never ask for one.
- **Docs:** start with [`docs/DEMO.md`](docs/DEMO.md) for the proof,
  [`docs/DECISIONS.md`](docs/DECISIONS.md) for what was verified and what
  changed, [`docs/DEPLOY.md`](docs/DEPLOY.md) for hosting, and
  [`docs/PROGRESS.md`](docs/PROGRESS.md) for the build log.
- **Licence:** MIT, see [`LICENSE`](LICENSE). Token prices and data by
  CoinGecko.

Built from 1 Dec 2026 for the Long Tail hackathon, CoinGecko API and
Superteam on Solana, Consumer Apps track, by team Verdikt Labs.
