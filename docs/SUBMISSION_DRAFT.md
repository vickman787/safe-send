# Superteam Earn submission draft — Safe Send

Status: **draft prepared, not submitted.** Do not submit this, and do not
sign in to Superteam Earn, until the user has seen the filled form and
approved it. The exact form fields still need to be checked on the live
Consumer Apps listing at submission time, because they were not verified
from inside a signed-in account during preparation. The GitHub repo and
the Vercel deploy are done and verified live (11 Dec 2026), and the
demo video is live on YouTube (12 Dec 2026). No placeholders remain.

- Hackathon: Long Tail, CoinGecko API x Superteam, on Solana
- Track: Consumer Apps
- Team: Verdikt Labs
- Deadline: submissions close 15 Dec 2026 at 23:59 UTC, and the team target
  is to submit by 15 Dec 2026 at 18:00 UTC

## Fields to fill

Title: Safe Send, check before you send

Live app URL: https://safesend.verdiktlabs.site
(verified live 11 Dec 2026, keep this exact URL)

GitHub repo URL: https://github.com/vickman787/safe-send
(verified live 11 Dec 2026, keep this exact URL)

Demo video URL: https://youtu.be/3YdDuAhFE8s
(2:32, under 3 minutes, real no-wallet block and Ada's Shop clean pass
with real USDC, script in docs/VIDEO_SCRIPT.md)

Demo wallet for judges, no wallet needed: paste
CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA into Wallet scan and scan.
You should see balances priced by CoinGecko, one lookalike, and Ada's
Shop as the only trusted contact. Then click "Check a payment from this
wallet" (this step matters, it checks against the demo wallet's history
with no wallet connected), paste the lookalike
3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf, choose USDT, amount 1:
expect a block, C1 and C2 fail. For the clean pass, check Ada's Shop,
3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf, with real USDC: a clean
pass after 12 Dec 2026, 08:46 WAT, when the address-age caution clears.
USDT still warns on top-10 holder concentration, so USDC is the
clean-pass token.

## Short description, for a one line field

Safe Send checks the whole Solana recipient address against people you
have paid, checks the token is the real one with CoinGecko data, and only
then lets you sign.

## Long description, for the main text field

Scammers plant lookalike addresses and fake tokens in your wallet
history. A lookalike starts and ends like an address you trust, and a
tiny dust payment puts it in your history, so a shortened address in a
wallet can hide exactly the part that is different. Bitquery counted
about 4.5 million Solana wallets targeted by lookalike addresses over
11 months, and in one case a small test payment was followed by a loss of
30,749.80 USDT to the lookalike.

Safe Send checks before you sign. It compares every character of the
recipient address with people you have actually paid and with your saved
contacts, it looks for dust planted in your history after a real payment,
it checks that the token is the real one using CoinGecko data, and it
shows the value in plain money. If a check fails, it stops the send,
shows both full addresses with the differing middle highlighted, and
offers to send to the trusted address instead. If every check passes, it
builds the transfer, simulates it, shows the fee and any account rent,
and your own wallet signs it. Safe Send never holds funds, and it never
asks for a seed phrase.

CoinGecko data is core to the product, and it is credited wherever it is
shown. We use the coin list with platform contracts to know the canonical
Solana mints, the contract lookup to tell whether a mint is a listed coin,
token prices for the value check and for dust classification, token info
for name, score, mint and freeze authority, and holder distribution,
pools for liquidity, and top holders for holder concentration on the
Analyst plan. Solana is used for wallet connect with Phantom and
Solflare, for wallet history and token account reads over RPC on
mainnet, and for the transfer itself, built as a checked token transfer
and signed by the user's wallet.

The demo is real, and a judge can repeat it without connecting a wallet.
Our demo wallet paid Ada's Shop 1 USDT on Solana mainnet, and a ground
lookalike address, matching the first three and last two characters, sent
dust back four seconds later. Paste the demo wallet into Wallet scan and
you will see its balances priced by CoinGecko, the lookalike, and the
trusted contact. Click "Check a payment from this wallet", paste the
lookalike, choose USDT and amount 1, and you will see the block, with
the planted dust as evidence. Check Ada's Shop with real USDC instead
and every check passes.
The transactions, the addresses, the detection thresholds, and the known
limits are all documented in the repo, including the honest limit that a
real send through the app screen itself has not been exercised with real
funds yet, while the demo sends, the simulation, and the send tests are
real and documented.

Safe Send is built for anyone who sends stablecoins, including people new
to crypto, merchants who get paid by customers, and families sending
money home. It is a small, complete flow, check, block or pass, then
sign, and it is ready to use next week.

Team Verdikt Labs, built during the Long Tail hackathon for the Consumer
Apps track. Token prices and data by CoinGecko.

## What to check on the live form before submitting

- Confirm the track selected is Consumer Apps, and only that track, as one
  project enters one track.
- Confirm every URL opens in a fresh browser session, the live app, the
  public repo, and the video, and that the video is under 3 minutes.
- Confirm the live app health check shows CoinGecko configured, and that a
  live scan of the demo Me address and a live check of the lookalike both
  work from the deployed site, not only locally.
- Confirm the README live link, video link, screenshots, setup steps,
  CoinGecko section, and Solana section are all final, with no placeholder
  left in the submitted text.
- Show the user screenshots of the filled form, with every field visible,
  and get his explicit approval before pressing submit.
- After submitting, save the confirmation screen, the submission link if
  one is given, and the exact time, and report all three to the user.
