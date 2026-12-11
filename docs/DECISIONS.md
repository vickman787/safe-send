# Decisions

Record of what was verified, what changed from the spec, and what is still unknown.
Checked 2026-12-10 (Milestone 0) against CoinGecko docs and the Long Tail Builder Kit.

## Verified from CoinGecko docs (10 Dec 2026)

- Pro base URL is `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`.
  Source: https://docs.coingecko.com/reference/coins-list and
  https://docs.coingecko.com/reference/endpoint-overview
- `/coins/list?include_platform=true` returns `{id, symbol, name, platforms: {solana: "<mint>"}}`
  in one response, no pagination. This is how the canonical-mint map is built (cached 24h).
- `/coins/{id}/contract/{contract_address}` — with `{id}` = `solana` — looks a mint up as a
  listed coin; 404 means not listed. The spec's `/coins/solana/contract/{mint}` form is correct.
- `/onchain/simple/networks/solana/token_price/{addresses}` returns price + 24h change +
  liquidity per mint. `/simple/token_price/solana?contract_addresses=…&vs_currencies=usd,eur,gbp,ngn`
  is the fiat variant. Both confirmed in the endpoint overview.
- `/onchain/networks/{network}/tokens/{address}/info` returns `name`, `symbol`, `decimals`,
  `coingecko_coin_id`, `gt_score`, `gt_verified`, `holders.count`,
  `holders.distribution_percentage.top_10`, `mint_authority` (`"no"` or an address),
  `freeze_authority`, `is_honeypot`, `developer_holding_percentage`.
  **So the spec's question is answered: yes, token info returns mint/freeze authority.**
  No RPC mint-account read is needed for C6; the RPC read is kept only as a fallback.
  Source: https://docs.coingecko.com/reference/token-info-contract-address
- `/onchain/networks/{network}/tokens/{address}/pools` returns top pools; token liquidity is
  also available as `total_reserve_in_usd` on `/onchain/networks/{network}/tokens/{address}`.
  The implementation sums `reserve_in_usd` across the top pools, per the spec.
- `/onchain/networks/{network}/tokens/{address}/top_holders` is Analyst+ (per the Long Tail
  Builder Kit KIT.md). C6 uses the `top_10` distribution from token info (all plans) as its
  primary holder-concentration signal and the top-holders endpoint only when the key allows it.
- Wallet endpoints exist and support Solana: `/onchain/wallets/{address}/balances`,
  `/onchain/networks/solana/wallets/{address}/transfers`,
  `/onchain/networks/solana/wallets/{address}/trades`, `/onchain/wallets/{address}/pnl`.
  They are NOT used for history in this build: the spec requires Solana RPC history, and the
  transfers endpoint's exact transfer shape was not verified. It is a possible fallback, not
  a dependency.
- Analyst plan for the hackathon: 500,000 calls/month, 500 RPM, free until 31 Dec 2026,
  claim form closed 12 Dec 2026 23:59 UTC. The user claimed the key on 10 Dec 2026; the
  key itself is not in this repo and was never shared with the builder.

## Changes from the spec (with reasons)

1. **C1 threshold gap — fixed generally, not as a demo-only exception.** The spec's demo
   uses a 3+2 lookalike, which triggers neither P=4/S=4 nor P>=3/S>=3. C1 now also fails
   when prefix>=3 AND suffix>=2 AND the recipient has planted dust in the owner's history
   (C2). A 3+2 match alone, with no planted dust, is a warn, not a fail. See `packages/core`.
2. **Design reference link not used.** The spec's Claude artifact link
   (https://claude.ai/artifact/5vhs2QLgVqbSNpf8QBE2J2) could not be verified as accessible.
   Section 8 of the spec (tokens, logo SVG, screens, copy) is implemented exactly as written
   there; nothing was taken from the link.
3. **Hosting: Vercel, not VPS — user decision 2026-12-10 ~21:27 WAT.** The spec's VPS/Caddy
   plan at `safesend.verdiktlabs.site` is superseded. SafeSend deploys on Vercel like Pulse
   (Vercel + `verdiktlabs.site` subdomain, e.g. `safesend.verdiktlabs.site`), with the
   CoinGecko key in Vercel environment variables. The repo is Vercel-ready: root
   `vercel.json` (Vite build from `apps/web`, `/api/*` served by the Hono serverless
   entry `api/[...path].ts`), and `docs/DEPLOY.md` documents the Vercel steps. No
   VPS/Caddy files were prepared; the VPS path is kept only as a brief note in
   `docs/DEPLOY.md`. No deploy has been made yet (Milestone 4).
4. **Scan caching: in-memory LRU in Milestone 2; SQLite deferred.** The spec's architecture
   mentions SQLite for scans. The API ships an in-memory LRU cache (60s for checks, 5 min
   for scans) in Milestone 2. A durable scan store is a Milestone 4/5 item; in-memory is
   enough for the hackathon demo and is stated honestly here, not hidden.
5. **History source is Solana RPC, as specified.** `getSignaturesForAddress` +
   `getTransaction` (jsonParsed), capped at 1,000 signatures / 90 days, and at 50 parsed
   transactions per check/scan to stay inside RPC limits. SPL transfers are read from
   parsed token-transfer instructions; SOL transfers from parsed system transfers.
   Token-account ownership is resolved via `getParsedTokenAccountsByOwner` for the owner
   and `getAccountInfo` for counterpart token accounts. If RPC history cannot be read,
   C1/C2 return `warn` ("could not read history") instead of a pass — never a fabricated pass.
6. **Demo fixture is labelled, not real.** Until the real demo wallets from spec §7 exist
   (Milestone 5, user-owned wallets), the API's `demo=true` mode and the web UI's
   "Try the demo" button use clearly labelled fixture addresses. They are illustrative
   strings, not a real poisoning case, and the UI says so. No result is presented as real
   when it came from the fixture.
7. **Milestone 4 — send flow built, not yet sent on mainnet (2026-12-10).**
   `apps/web/src/lib/send.ts` builds a `transferChecked` (SPL) or a plain SOL
   transfer, simulates it, and only then asks the wallet to sign. The recipient
   token account is created when needed and its rent is shown before signing.
   No real mainnet send has happened: that needs the user to confirm the exact
   amount and recipient in chat first, and that approval has not been given.
   Live proof so far is read-only (a real SOL transfer built and simulated
   against mainnet RPC; a full live `transferChecked` simulation was blocked
   because the public RPC rate-limits `getTokenLargestAccounts` and the devnet
   faucet is closed). See `docs/PROGRESS.md`.
8. **CoinGecko key: connected in the vault, verified live via the connector
   (2026-12-10), but NOT in this repo.** `/ping` ok, `/coins/list` returned
   20,952 coins, USDC Solana mint matches. The vault does not reveal the key,
   so `~/workspace/safe-send/.env` still does not exist and the local API still
   returns an honest 503 for live CoinGecko calls until the user pastes the key
   into `.env` themselves. Do not work around this by inventing a key.
9. **Milestone 5 — demo setup trap, found while writing `docs/DEMO.md`
   (2026-12-10).** The lookalike's SOL must be funded from Ada's Shop (or
   any wallet except Me), never from Me: `readHistory` gives SOL transfers no
   USD value, so the dust filter (`amountUsd < $0.01`) does not apply to
   them, and any SOL outgoing from Me — even a tiny one — makes the
   lookalike a trusted contact, which turns the C1 block into a pass. The
   dust USDC Me sends the lookalike is safe (its USD value is known, so it
   is filtered from trusted). Related known limit, not fixed in M5:
   `readRecipientStats` counts any non-zero incoming transfer as a real
   payment, so the dust USDC Me sends the lookalike counts toward its
   "received a real payment" count; C1+C2 still fail, so the demo still
   blocks, but C4 may pass on a dust-funded address. Screenshots in M5 were
   taken headlessly with the Playwright browser cache on this machine
   (script at `~/workspace/safe-send-shots/shots.mjs`); the mobile header
   fix (wrap + hide the Solana pill below 640px) was verified at 375px.

## Confirmed vs assumptions vs unknowns

- Confirmed: Long Tail hackathon, Consumer Apps track, submissions close 15 Dec 2026
  23:59 UTC; team Verdikt Labs; CoinGecko data must be core and attributed; Solana use
  required; public repo + live app + demo video <= 3 min + README required.
- Assumption: the user has (or will set up) a VPS reachable at safesend.verdiktlabs.site
  for the Milestone 4 deploy; if not, Vercel is the fallback. The DNS record and VPS
  commands are the user's, per the spec.
- Assumption: Helius free-tier RPC (or the public mainnet RPC) can serve
  `getSignaturesForAddress` + `getTransaction` for the demo wallets within rate limits.
  Verified only by the M0 script's shape check, not by a live keyed call (no key was given
  to the builder).
- Unknown: whether the CoinGecko `top_holders` endpoint is reachable on the claimed
  Analyst key (plan says Analyst+, key claimed 10 Dec). C6 does not depend on it.
- Unknown: the exact Superteam Earn submission form fields (to be checked at submission).
- Blocked (not stalling the build): the CoinGecko Analyst key is connected in
  the vault (custom.coingecko, verified live 2026-12-10) but the vault does not
  reveal it, so `~/workspace/safe-send/.env` still does not exist and the API
  runs in demo/503 mode without it. The user sets `COINGECKO_API_KEY` and
  `SOLANA_RPC_URL` in `.env` for live data. The design link (above) was not
  accessible.

## Name

"Safe Send" is a working name for the hackathon only. "SafeSend" is an existing
tax-software company (safesend.com) and "Safe" is a major crypto-wallet brand.
Rename before any public launch beyond the hackathon (spec §13).
