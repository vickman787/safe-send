# Deploy — Safe Send

Status: **Deployed and verified live on 11 Dec 2026** at https://safesend.verdiktlabs.site (health: CoinGecko on, demo off; live scan finds the lookalike, live check blocks it, Ada's Shop path is caution). Not submitted yet.
Milestones 0 to 5 are done, the demo transactions are done, and the
C1 + C2 block is verified from live onchain history, see `docs/DEMO.md`.
The steps below are ready to run, and they still need the user's final
approval for the GitHub push, the Vercel deploy, the video recording, and
the Superteam Earn submission. Nothing here has been executed yet.

## Proposed GitHub repo, for approval

- Repo name: `safe-send`
- Owner: `vickman787`, so the full name would be `vickman787/safe-send`
- Visibility: public, as the submission needs a public repo
- Description: "Safe Send, check before you send. It checks the whole Solana
  recipient address against people you have paid, checks the token is the
  real one with CoinGecko data, and only then lets you sign."
- Licence: MIT, already in the repo

Known constraint, from the Ariadne work: the connected GitHub App cannot
create repos, the API returns 403. The browser route works, so the plan is
to create the empty public `safe-send` repo in the GitHub web UI first,
with no README, no licence, and no gitignore added by GitHub, then push
this local repo to it. Do not try to create the repo through the GitHub
App API, it is expected to fail.

Before any push, re-run the secret scan in the Milestone 6 report. The
repo must contain no `.env`, no keypair files, and no API key. The demo
burner keypairs live outside the repo in `~/workspace/safe-send-demo-keys/`
and must never be added.

## Vercel, chosen over VPS

Hosting is Vercel, chosen by the user on 2026-12-10, which supersedes the
spec's VPS and Caddy plan. The domain is `safesend.verdiktlabs.site`.
Do not retry the Vercel CLI login, the user declined that device-auth
approval before. Use the Vercel dashboard, signed in with GitHub, or the
connected Vercel integration.

What is already prepared in the repo:

- `vercel.json` sets the install command to `npm install`, the build
  command to `npm run build --workspace=@safe-send/web`, the framework to
  Vite, and the output directory to `apps/web/dist`.
- `api/[...path].ts` is the serverless entry. Vercel routes every `/api/*`
  request there, and the Hono app handles `/api/health`, `/api/check`,
  `/api/scan`, and `/api/token`.
- The web app uses in-page state for its Check, Scan wallet, and Contacts
  screens, not URL routes, so no SPA rewrite rule is needed.
- The web build passes locally. One chunk-size warning for the wallet
  adapter bundle is expected and is not a failure.

Steps, after approval:

1. Create the Vercel project from the public GitHub repo, with the root
   directory set to the repo root. Vercel reads `vercel.json` from there.
2. Set the environment variables in the table below, in the Vercel project
   settings, for Production. Never put them in the repo.
3. Deploy, then check the Vercel preview URL before adding the domain.
4. Add the custom domain `safesend.verdiktlabs.site` in the Vercel project
   under Settings, then Domains. Vercel will show the DNS record to add,
   usually a CNAME for `safesend` pointing to a Vercel target. Add exactly
   the record Vercel shows, where `verdiktlabs.site` DNS is managed, then
   wait for Vercel to mark the domain as valid and issue the certificate.
5. Verify the live app, see the checks below.

### Environment variables the user must set in Vercel

| Variable | Value | Notes |
|---|---|---|
| `COINGECKO_API_KEY` | The claimed CoinGecko Analyst Pro API key | Required for live checks. The user must paste this himself in Vercel, see the key note below. |
| `SOLANA_RPC_URL` | A Solana mainnet RPC URL, for example `https://api.mainnet-beta.solana.com` | Optional in code, it falls back to the public RPC. A dedicated RPC such as Helius is better, because the public RPC rate limits some calls. If the URL contains a key, it stays only in Vercel. |
| `ALLOWED_ORIGIN` | `https://safesend.verdiktlabs.site` | Sets the CORS origin for the API. If it is left unset, the API allows any origin. |

`PORT` is only for the local Node server and is not needed on Vercel.

### CoinGecko key note, read this before deploying

The CoinGecko key is connected in the secure vault as `custom.coingecko`
and was verified live through that connector, with the ping answering,
the coin list returning, and the USDC Solana mint matching. The vault
does not reveal the stored key, so it cannot be copied into a local
`.env` file, and it cannot be copied into Vercel either. The user must
paste the key himself, once, into the Vercel project environment
variables as `COINGECKO_API_KEY`, and into `~/workspace/safe-send/.env`
if he wants the local API and verify script to run live. No key is in
the repo, in the frontend, or in any log, and none should be added.

Without `COINGECKO_API_KEY` on Vercel, the deployed app will load and the
labelled demo fixture will work, but live scan and check calls will return
a plain 503. That would make the judge path fail, so the key step is not
optional for submission.

### Verify after deploy

```sh
curl https://safesend.verdiktlabs.site/api/health
# expect: {"ok":true,"coingecko":true,"demo":false} or equivalent with coingecko true

curl -s https://safesend.verdiktlabs.site/ | grep -i cg-pro
# expect: no output, the key and its header name must not be in the page
```

Then, in the browser: Wallet scan on the demo Me address
`CgTcYhcnD45Lti7MugmgPxh5U4xotj6mYQwqbQbMXGJA` should show one lookalike
and Ada's Shop as a trusted contact. Check on the lookalike
`3zgi8L51VQkfBmXu9qpEgANmLBLdmkz1RuVzWyvNY2gf` should block. Take the
passed-screen screenshot from the Ada's Shop path at that point, and add
it to the README before submitting.

## VPS and Caddy, superseded

The spec wanted the VPS behind Caddy at `https://safesend.verdiktlabs.site`,
with the user running VPS commands and adding the DNS record. That path is
superseded by the Vercel decision above, and no VPS files were prepared
beyond this note. The empty `deploy/` folder is left from the spec layout
and is not used.

## Secrets

Keys live only in the hosting provider's environment variables, or in a
local `.env` that is gitignored. Never in the repo, never in frontend
code, never in logs, and never in chat. The demo burner keypairs live
outside the repo and must never be committed, uploaded, or shared.
