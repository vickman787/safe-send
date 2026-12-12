# Demo video script — Safe Send

Status: **final re-record script, updated 11 Dec 2026.** Earlier versions
were recorded locally (latest 2:46 with balances) but superseded by the
11 Dec fixes. Record the final version on Sat 12 Dec 2026 after
08:46 WAT, when Ada's Shop's address-age caution clears, so Ada's Shop
with USDC shows a clean pass. Length target is 2 minutes 45 seconds,
and it must stay under 3 minutes. Record the live app at
https://safesend.verdiktlabs.site, so every check in the video is a live
check, with balances shown. Do not record the labelled demo fixture as
if it were real. If a fixture screen is shown at all, say on camera that
it is labelled demo data. Leave the finished video for the user's
approval, no upload or submission without his go-ahead.

Before recording, have these ready in a notes file so you can paste them
without typing on camera:

- Me, for Wallet scan: `CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA`
- Ada's Shop, the trusted address: `3zgQ5VG2do7JGFC1yRKxQGzt2MCqAhGQYxxYZk6VjAgf`
- Lookalike, for Check: `3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf`
- The 1 USDT payment on Solscan, and the dust-back transaction on Solscan,
  linked in `docs/DEMO.md`.

One honest limit to keep in the recording. The demo sends are real mainnet
transactions from the demo burner wallets, and the block is verified from
live history. A new send through the app screen itself should only be
recorded if the user approves the exact amount and recipient first and the
signing wallet is set up safely. The safe default in this script is to
show the passed checks, the simulation, the fee, and then the confirmed
demo payment on Solscan. Do not import a burner key by pasting it into a
website, and do not show any key, seed phrase, or environment variable on
screen.

## Shot list and voiceover

### 0:00 to 0:20, the problem

Screen: Safe Send home page, then zoom or highlight a shortened address in
the copy. Keep the logo and the headline in frame.

Voiceover: "Wallets shorten addresses, so you see the start and the end,
and you miss the middle. Scammers copy those ends, plant a tiny dust
payment in your history, and wait for you to copy the wrong address.
Bitquery counted about four and a half million Solana wallets targeted
this way in eleven months."

### 0:20 to 0:50, scan the real demo wallet

Screen: go to Wallet scan, paste the Me address, run the scan. Hold on
the result: the tokens in this wallet with balances priced by CoinGecko,
one lookalike address, and Ada's Shop as a trusted contact. Point at
the balances, then the lookalike row, then the trusted contact.

Voiceover: "This is a real demo wallet, and anyone can scan it without
connecting anything. Safe Send shows what it holds, priced by
CoinGecko, and read its recent history. It found a lookalike address
pretending to be Ada's Shop, a shop this wallet really paid. It also
found Ada's Shop itself, as a trusted contact, because the real payment
is in the history."

Note for the recording: this demo wallet is not claimed to hold a fake
token, so do not say that it does. The fake token check is shown in the
next step through the real token evidence, and the scan screen also
checks tokens a wallet holds against CoinGecko data.

### 0:50 to 1:30, paste the lookalike and get blocked

Screen: click "Check a payment from this wallet" on the scan result, so
the Check page shows "Checking as CgTc…GJA (read only)". Paste the
lookalike address, choose USDT, enter amount 1, and run the checks.
This is the real block with no wallet connected. Hold on the red
banner, then scroll slowly through the whole-address comparison and
the evidence rows. Make sure the CoinGecko credit next to the token
evidence is visible.

Voiceover: "Now I check a payment from this wallet, no wallet
connected, and paste the lookalike, the address someone might copy by
mistake. Stop. It starts and ends like Ada's Shop,
but the middle is different, and Safe Send shows me the whole address so
I can see it. It also planted itself in the history, sending dust back
four seconds after the real one USDT payment. And my token is checked
too, this is real USDT, verified with CoinGecko data, with the price shown
in plain money."

### 1:30 to 2:05, send to the real address instead

Screen: click "Send to Ada's Shop instead", switch the token to real
USDC (USDT still warns on top-10 holder concentration, so USDC is the
clean-pass token), run the checks again, and hold on the passed screen.
Verify the clean pass is real before recording this scene, it depends
on the address-age caution clearing after 12 Dec, 08:46 WAT. Show the
amount, the value in dollars, and the recipient. Do not sign, no
wallet is connected in this path, cut to the confirmed demo payment
on Solscan.

Voiceover: "One click switches me to the real Ada's Shop. With real
USDC, every check passes. The whole address matches the one I paid
before, the token is real, and the value is clear before I sign
anything. My wallet signs every transaction, and Safe Send never holds
my funds. This payment is already confirmed on Solana, and here it is
on Solscan."

### 2:05 to 2:30, how it works

Screen: show the README "How CoinGecko API is used" table for a few
seconds, then the "How Solana is used" section. Keep it moving, do not
read the table.

Voiceover: "Under the hood, CoinGecko data tells us the real token
contracts, the prices, the liquidity, and the holder risk, and every use
is credited on screen. Solana gives us the wallet, the history, and the
signing. The checks run before the send button ever lets you sign."

### 2:30 to 2:45, who it is for, and close

Screen: back to the Safe Send home page, logo and headline in frame. End
on the live address, shown as text on screen, not spoken character by
character.

Voiceover: "Safe Send is for anyone who sends stablecoins, from a person
paying a shop, to a merchant, to someone sending money home. Check before
you send, and check the middle, not just the ends."

On-screen closing text: "Safe Send, check before you send.
safesend.verdiktlabs.site, team Verdikt Labs, Long Tail Consumer Apps."

## Recording checklist

- Record at 1080p if possible, with the browser zoom set so addresses and
  evidence rows are readable. Test that the full lookalike and Ada's Shop
  addresses can be read when paused.
- Use voiceover, recorded in one quiet take per section, then join the
  sections. Keep the pace calm, and leave a short pause on the blocked
  banner and on the passed banner.
- Check the final length is under 3 minutes before uploading.
- Upload to YouTube, Loom, or X as the submission allows, with the title
  "Safe Send, check before you send, Long Tail demo". Put the live app
  link and the demo Me address in the description, so a judge can scan it.
- Watch the uploaded video once, in full, and confirm no key, seed phrase,
  environment variable, or private tab is visible in any frame.
- Add the final video link to the README and to the submission draft, then
  show the filled submission to the user for approval before submitting.
