# Progress log — Safe Send

## Milestone 0 — Setup (2026-12-10, Thu night)
- Repo scaffolded at `~/workspace/safe-send`, npm workspaces (packages/core, apps/api, apps/web).
- CoinGecko docs verified (see docs/DECISIONS.md): coins/list, contract lookup, onchain
  token price, token info (mint/freeze authority confirmed), token pools, top holders (Analyst+).
- Design reference link not accessible; spec §8 implemented as written instead.
- No CoinGecko/RPC key given to the builder; API runs in demo/503 mode without them.
- Blockers recorded in docs/DECISIONS.md. Build continued on the parts that don't need keys.

## Milestone 1 — Core checks (2026-12-10)
- packages/core: address helpers, canonical-mint map, checks C1–C6, verdict, scan aggregation.
- C1 fix applied: prefix>=3, suffix>=2 + planted dust also fails (demo 3+2 case).
- Vitest suite passing (see test count in the milestone report).

## Milestone 2 — API (2026-12-10)
- apps/api (Hono): GET /api/health, POST /api/check, POST /api/scan, GET /api/token.
- Zod validation, per-IP rate limiting, in-memory LRU cache, CoinGecko + Solana RPC clients.
- Demo mode (demo=true) with clearly labelled fixture; 503 with a plain message when no key.

## Milestone 3 — UI (2026-12-10)
- apps/web (React 19 + Vite + Tailwind): home/check, blocked, passed, scan, contacts.
- Light + dark themes per spec §8, Manrope / IBM Plex Mono, logo mark, CoinGecko attribution.
- Wallet connect (Phantom/Solflare) present; Send is Milestone 4 and its button is disabled
  with an honest note. No real send is built or tested in this run.
- Verified live locally: `vite build` passes, web dev server serves the app, `/api/health`
  proxies to the API (200). Demo check via the live API returns a real block
  (C1 3+2+dust + C2, "3 minutes after your real payment"); live check without a key
  returns an honest 503.
- Tests: 42 core + 10 API = 52 passing. Typecheck clean (core, api, web). Web build clean.
- Hosting: Vercel (user decision 2026-12-10 ~21:27 WAT, supersedes the spec's VPS plan).
  `vercel.json` + `api/[...path].ts` prepared; nothing deployed, no GitHub repo created.

## Milestone 4 — Send (2026-12-10)
- `apps/web/src/lib/send.ts`: `buildTransfer` (transferChecked for SPL tokens,
  plain SOL transfer for native SOL), `simulateTransfer`, `toBaseUnits` (string
  maths, no float error). Build, then simulate, then sign — never the other way.
- Check page: the disabled Send button is now the real flow. On pass/caution it
  shows the amount, value, recipient, rent (when the recipient has no token
  account yet, with the refund note) and the estimated fee after simulation,
  then asks the wallet to sign. After sending it shows the signature with a
  Solscan link and adds a "Sent" entry to Recent checks. Wallet rejection is
  reported plainly ("You declined in your wallet. Nothing was sent.").
- On block: "Send to <trusted> instead", Cancel and Report as before, plus the
  spec's small deliberate path — "I understand the risk" asks the user to type
  the first 6 and last 6 characters of the recipient before "Send anyway"
  becomes available. Demo mode never signs: it stops with a plain explanation.
- Tests: 12 new web tests (fake RPC, no network, no signing) — 42 core + 10 API
  + 12 web = 64 passing. Typecheck clean (core, api, web). Web build clean.
- Live proof (read-only, nothing signed, nothing sent): a real SOL transfer
  built against mainnet RPC fetched a live blockhash, simulated, fee 5,000
  lamports, refused as expected for an unfunded payer (`InvalidAccountForFee`).
  A full live transferChecked simulation could not be completed: the public
  RPC rate-limits `getTokenLargestAccounts` (429) and the devnet faucet is
  closed (410), so no funded test wallet was available. The SPL path is covered
  by the 12 unit tests. A real mainnet send still needs the user to confirm the
  exact amount and recipient in chat first — that approval has not been given.
- No GitHub repo, no push, no deploy in this run. Deploy still awaits the
  user's approval; `docs/DEPLOY.md` updated to record that the send flow is
  built and only the deploy step is left.

## Milestone 5 — Demo data + polish (2026-12-10)
- Contacts: import is now a tested parser (`apps/web/src/lib/contacts.ts`,
  `parseContactsImport`) that reports imported / skipped / flagged counts,
  skips rows with no name, a bad address or a duplicate, and flags (but still
  imports) rows that look like an existing contact. Adding a contact that
  looks like an existing one warns and offers "I checked it — save anyway"
  instead of blocking outright. Export reports the count. Empty state is a
  card with the logo and guidance. Add-contact form stacks on small screens.
- C6 display: the check list shows a "Token risk" tag on C6 and lists its
  plain-language problems as bullets when it warns. The C6 flag logic is now
  one shared helper (`tokenRiskFlags`) used by the check and by the wallet
  scan, so a fake token's scan row shows its mint/freeze/liquidity/holder
  flags under "CoinGecko says".
- Scan: "People you have paid" section lists trusted contacts from the scan;
  names are filled in from saved contacts (history alone has no names).
  "Mark as scam" confirms what was marked. Errors have a "Try again" button.
  A "No scan yet" empty state explains the read-only scan before the first run.
- Mobile: at 375px the header overflowed — the wallet button was clipped.
  Fixed by letting the header controls wrap and hiding the decorative Solana
  pill below 640px (media query kept last in `index.css`, after the `.pill`
  rule, so it wins). Verified with a 375px screenshot: nothing clipped.
- Screenshots: 4 desktop shots in `docs/screenshots/` (home, blocked demo,
  scan demo, contacts empty state) plus 2 mobile shots (home, contacts),
  taken headlessly with the Playwright browser cache on this machine; the
  script lives at `~/workspace/safe-send-shots/shots.mjs` (it is outside the
  repo because /tmp is wiped between sessions). README has a Screenshots
  section and a "Demo addresses" table with placeholders to fill in.
- Demo data: `docs/DEMO.md` is now the exact step-by-step for the user to
  run on their own wallets (Me, Ada's Shop, ground lookalike). It includes
  the one trap found while writing it: the lookalike's SOL must come from
  Ada's Shop, never from Me — any SOL outgoing from Me makes the lookalike
  trusted, because SOL history reads carry no USD value so the dust filter
  does not apply. No demo wallets were created in this run; no keypair, seed
  phrase or key was generated, funded or sent by the builder.
- Tests: 44 core + 10 API + 16 web = 70 passing. Typecheck clean (core, api,
  web). Web build clean. No `.env` exists; no key value in the repo.
- Not done in this run: no real demo wallets (user's step, see `docs/DEMO.md`
  and the report), no GitHub repo, no push, no deploy, no demo video (M6),
  no passed-screen screenshot (needs a live check, which needs the key in
  `.env` first).

## Milestone 6 — Prepared, not executed (2026-12-11)
- Demo transactions done and block verified earlier on 2026-12-11, see
  `docs/DEMO.md`. Tests: 72 passing (44 core, 12 API, 16 web), web build
  clean with one expected chunk-size warning.
- Repo readiness: secret scan clean, no `.env`, no keypair files, and no
  API key in the repo. Only the CoinGecko header name, environment variable
  names, empty placeholders, public demo addresses, and transaction
  signatures appear. `.gitignore` now also covers `.env.*` except
  `.env.example`, `.vercel/`, and keypair-style JSON names.
- README updated with the real demo addresses and signatures, current
  screenshots note, How CoinGecko and How Solana sections, and setup steps.
  Live URL and video link are placeholders until deploy and recording.
- Proposed GitHub repo, for user approval: public `vickman787/safe-send`.
  The connected GitHub App cannot create repos (API 403, known from
  Ariadne), so the plan is to create the empty repo in the GitHub web UI,
  then push. No repo was created and nothing was pushed in this run.
- Vercel readiness recorded in `docs/DEPLOY.md`: `vercel.json` and
  `api/[...path].ts` are prepared, with the exact environment variables
  and domain steps for `safesend.verdiktlabs.site`. No deploy was done,
  and the Vercel CLI login was not retried. The user must paste
  `COINGECKO_API_KEY` into Vercel himself, because the vault does not
  reveal the stored key.
- Video script and shot list written in `docs/VIDEO_SCRIPT.md`, under
  3 minutes, using the real demo. Not recorded yet.
- Submission draft written in `docs/SUBMISSION_DRAFT.md` for the Consumer
  Apps track, team Verdikt Labs, with live, repo, and video placeholders.
  Not submitted, and Superteam Earn was not signed in to.
- Waiting on the user's final approval to push, deploy, record, and submit.

## README detail pass and logo assets (2026-12-11)
- User approved the repo name `vickman787/safe-send` and asked for the
  repo to be as detailed as a reference repo he supplied, with the Safe
  Send logo added to the repo. Push and deploy were not approved yet, and
  neither was done in this run.
- Logo: the existing Twin check mark from spec section 8 and the app
  (`apps/web/public/mark.svg`) is now also in `docs/assets/` as
  `logo.svg`, `logo-dark.svg`, `logo.png` and `logo-dark.png` at 512 by
  512, plus `social-preview.png` at 1280 by 640 for the GitHub repository
  social preview upload. No generated image, no new colours: ink
  `#0D1B2A`, light `#F2F4F5`, green `#13A876`, dark background `#0D1B2A`.
  The README embeds the logo at the top, with a dark-mode variant, and
  records that the social preview upload is a manual GitHub Settings step.
- README rewritten at reference-level detail, with SafeSend's real facts
  only: logo and tagline, Try it links with honest pending labels, At a
  glance table, Why Safe Send, captioned product tour with the existing
  demo-mode screenshots, what each part delivers, how it works with a
  flow diagram, the six checks table, rules and thresholds and limits,
  public versus private data table, real demo proof with addresses,
  signatures, timing and balances, how CoinGecko is used, how Solana is
  used, network and token reference, architecture diagram and process
  responsibilities, API routes, technology and repository layout, run
  locally with prerequisites and configuration, tests and verification,
  production deployment on Vercel, and current limits and support.
- Honesty kept: live app and video are labelled pending, screenshots are
  labelled demo-mode fixture shots, no passed-screen screenshot was
  faked, the app-interface send with real funds is stated as not yet
  exercised, and the CoinGecko key step for Vercel and local `.env` is
  stated plainly. No reference-repo content, services, or claims were
  copied, and no work was done on that repo.
- Waiting on the user's approval of the README look before any push.

## 11 Dec 2026, live deploy verified, README updated

- GitHub repository live: https://github.com/vickman787/safe-send
- Vercel deploy live: https://safesend.verdiktlabs.site, health
  `{"ok":true,"coingecko":true,"demo":false}`.
- Live scan of demo Me finds the lookalike pretending to be Ada's Shop,
  trusted Ada only. Live check of the lookalike, 1 USDT, verdict block,
  C1 and C2 fail, C3 and C5 pass with CoinGecko data. Live check of
  Ada's Shop, 0.05 USDT, verdict caution: address, dust, token, and value
  checks pass with owner history, recipient-age and token-risk checks warn.
- Live screenshots taken 11 Dec 2026: `docs/screenshots/07-live-scan.png`
  (real scan of Me) and `docs/screenshots/08-caution-ada.png` (check of
  Ada's Shop, 0.05 USDT, no wallet connected, so the history-comparison
  check warns). PNG upload to GitHub and README embedding are the next
  step; the README text update does not embed them until they are in the
  repo, so no broken image link is shown.
- Video not recorded yet. Submission not done yet.

## 11 Dec 2026, balances added

- Check page: with a wallet connected, shows the selected-token balance
  and SOL balance for fees near the amount field, updates on token or
  wallet change, treats no token account as 0, and warns plainly with
  signing disabled when the amount is more than the balance. Checks can
  still run. Balances are public data read in the browser; no server RPC
  key is exposed.
- Scan: API response now includes `heldTokens` (mint, symbol, name,
  amount, CoinGecko price and dollar value or honest nulls, CoinGecko
  coin id), including native SOL. Scan page shows a "Tokens in this
  wallet" section with balances, values, and a priced total, distinct
  from the fake-token section. Demo fixture scan carries the same shape
  and stays labelled demo.
- Tests: 79 passing (46 core, 12 API, 22 web), typecheck clean, web
  build clean.

## 11 Dec 2026, judge-review fixes 1 to 5

- Fix 1, critical: duplicate CoinGecko symbols no longer block real
  tokens. A listed mint passes C3 first, any same-symbol candidate
  carrying the mint means not an impostor, and an unlisted impostor
  reports the preferred curated mint (real USDC `EPjFW...`, not a bridged
  variant). Core and mocked-API regression tests cover bridged-first
  USDC, tether-second USDT, and a listed long-tail symbol collision.
- Fix 2: Scan page now has "Check a payment from this wallet", opening
  Check with the scanned address as read-only owner ("Checking as
  CgTc...GJA (read only)", with a change link), plus an optional
  "Check as wallet (read only)" field on Check. No wallet connection is
  needed for the judge path Scan Me, then Check lookalike, then block,
  and nothing can be signed as the read-only address.
- Fix 3: C6 no longer warns on mint/freeze authority for curated issuer
  stablecoins USDC, USDT, PYUSD, and EURC (PYUSD and EURC Solana mints
  confirmed from CoinGecko, coin ids paypal-usd and euro-coin). It shows
  issuer control as an info line. Liquidity and holder checks still
  warn, so USDT still cautions on about 61 percent top-10 holders,
  while USDC passes C6.
- Fix 4: Open Graph and Twitter card tags added to `apps/web/index.html`,
  pointing at `https://safesend.verdiktlabs.site/social-preview.png`.
  The 1280x640 image is copied to `apps/web/public/social-preview.png`
  locally; the binary still needs uploading to GitHub before the live
  image URL can return 200 from a GitHub deploy.
- Fix 5: core C4 takes `now` from the caller, the API supplies it, and
  core no longer reads the clock. README gained a "For judges, in 60
  seconds" box and an exact no-wallet judge path. Video is recorded
  locally, not uploaded or linked yet; the clean-pass recording waits
  until after 12 Dec 08:46 WAT, and no real in-app send was done in
  this fix pass.
- Tests after each fix, final suite 91 passing: 56 core, 13 API,
  22 web.

- 12 Dec 2026: final demo video recorded after Ada's Shop age caution
  cleared (08:46 WAT), approved by the user, and uploaded public on
  YouTube: https://youtu.be/3YdDuAhFE8s (2:32). It shows the real
  no-wallet judge-path block and Ada's Shop clean pass with real USDC,
  with CoinGecko-priced balances. README and submission draft now link
  it. Submission itself is still not done; it waits for the filled
  form to be shown and approved.

- 17 Dec 2026: 100-wallet feedback run, after submission. 100 distinct
  generated Solana addresses as synthetic scenario wallets (not real
  users, not funded mainnet wallets, no funds moved), 25 scenarios with
  4 wallets each, constructed histories through the real core checks,
  deterministic seed 20261217. Result 100 of 100 expected verdicts, no
  core bugs found, no app code, thresholds, or demo wallets changed.
  Sampled live checks only: health CoinGecko on demo off, real USDC C3
  pass, fresh empty wallet scan clean but reporting history unavailable
  rather than empty, a wording friction noted for after judging. USDT
  holder-concentration caution and no-expiry planted-dust block recorded
  as feedback themes. Script `scripts/feedback-100-wallets.mjs`, summary
  `docs/feedback-100-wallets.json`, documented in README "Feedback:
  100-wallet scenario run". Existing suite still 91 passing. Prepared
  locally only, not pushed, pending explicit approval during judging.

- 19 Dec 2026: README restructured judge-first in the Jennycruzy/elsewhere
  pattern, at the user's request, locally only, not pushed. Badges, what
  it means for your money, what only Safe Send does, numbered evidence,
  sponsor feature table with code locations, Measured table, check it
  yourself in 90 seconds, for the judges table, all with SafeSend real
  numbers only. Judges box pass wording updated to the clean pass.
  Live re-verified 19 Dec: health CoinGecko on demo off, lookalike
  block C1/C2 fail, Ada's Shop USDC pass all six green. MIT LICENSE
  already present in repo. No app code, thresholds, demo wallets, or
  funds changed. Push waits for explicit approval during judging,
  results 22 Dec.
