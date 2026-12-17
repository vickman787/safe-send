#!/usr/bin/env node
/**
 * 100-wallet feedback run for Safe Send (17 Dec 2026).
 *
 * Honest labelling: these are 100 distinct GENERATED Solana addresses used
 * as synthetic scenario wallets. They are not 100 real users and not funded
 * mainnet wallets, and no funds move. Each wallet gets a constructed
 * payment-history scenario run through the real SafeSend core checks
 * (packages/core). The real mainnet proof remains the Me / Ada's Shop /
 * lookalike demo wallets in the README.
 *
 * Deterministic: fixed seed, fixed clock, so anyone can reproduce the exact
 * same 100 wallets and results offline:
 *
 *   npm run build --workspace=@safe-send/core
 *   node scripts/feedback-100-wallets.mjs            # offline, deterministic
 *   node scripts/feedback-100-wallets.mjs --live     # + a few sampled live API checks
 *
 * Output: docs/feedback-100-wallets.json (summary, no keys, nothing secret;
 * the generated addresses are public scenario fixtures, not funded wallets).
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SEED_CANONICAL, isValidAddress, runChecks, scanWallet,
} from "../packages/core/dist/index.js";

const SEED = 20261217;
const NOW = Date.parse("2026-12-17T12:00:00.000Z");
const HOUR = 3600_000, DAY = 24 * HOUR;
const iso = (ms) => new Date(ms).toISOString();

// mulberry32, small deterministic PRNG.
let state = SEED >>> 0;
function rand() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const pick = () => B58[Math.floor(rand() * B58.length)];
function genAddress(len = 44) {
  let a = "";
  for (let i = 0; i < len; i++) a += pick();
  return a;
}
function differentChar(c) {
  let n = pick();
  while (n === c) n = pick();
  return n;
}
/** Address sharing exactly `prefix`/`suffix` chars with `trusted`, middle different. */
function lookalikeOf(trusted, prefix, suffix) {
  const mid = trusted.slice(prefix, trusted.length - suffix).split("");
  mid[0] = differentChar(trusted[prefix]);
  if (suffix > 0) mid[mid.length - 1] = differentChar(trusted[trusted.length - suffix - 1]);
  for (let i = 1; i < mid.length - 1; i++) if (rand() < 0.7) mid[i] = pick();
  return trusted.slice(0, prefix) + mid.join("") + (suffix ? trusted.slice(-suffix) : "");
}

// --- Token fixtures (shapes mirror live CoinGecko answers, Dec 2026) ---
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
const BRIDGED_USDC = "F3UfckxLPtCmFQZ8WDkDsYiwDHFzpdFrC1sfNkEofJH1"; // listed bridged variant seen live
const usdcInfo = { mint: USDC_MINT, symbol: "USDC", name: "USD Coin", coingeckoCoinId: "usd-coin", priceUsd: 1.0, liquidityUsd: 5.1e10, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 41.1 };
const usdtInfo = { mint: USDT_MINT, symbol: "USDT", name: "Tether", coingeckoCoinId: "tether", priceUsd: 1.0, liquidityUsd: 1.18e9, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 61.2 };
// Canonical list with duplicate symbols FIRST, as CoinGecko's list can order them.
const canonicalDupes = [
  { id: "bridged-usdc-fixture", symbol: "USDC", name: "Bridged USD Coin", solanaMint: BRIDGED_USDC },
  { id: "bridged-usdt-fixture", symbol: "USDT", name: "Bridged Tether", solanaMint: genAddress() },
  ...SEED_CANONICAL,
];

const oldStats = (address) => ({ address, firstSeenAt: iso(NOW - 90 * DAY), receivedNonDustCount: 12, sentCount: 9, sentToDistinctCount: 6, onlyTinySends: false });
const trustedOf = (address, name = "Ada's Shop") => ({ address, name, lastPaidAt: iso(NOW - DAY), lastPaidAmount: 25, lastPaidSymbol: "USDT", lastPaidUsd: 25, source: "history" });
const paidTx = (owner, to, at = NOW - DAY) => ({ from: owner, to, symbol: "USDT", amount: 25, amountUsd: 25, timestamp: iso(at) });
const dustTx = (from, owner, at) => ({ from, to: owner, symbol: "USDT", amount: 0.000001, amountUsd: 0.000001, timestamp: iso(at), signature: "synthetic-fixture" });

function base(owner, recipient, trusted, extra = {}) {
  return {
    owner, recipient, mint: USDC_MINT, amount: 25, currency: "USD",
    trusted, incoming: [], outgoingToTrusted: trusted.map((t) => paidTx(owner, t.address)),
    tokenInfo: usdcInfo, recipientStats: oldStats(recipient),
    canonical: canonicalDupes, historyAvailable: true, now: NOW, ...extra,
  };
}
const verdictIs = (expected) => (out) => out.verdict === expected;

// Each scenario: build(owner) -> { run(): {ok, detail}, expected }
const SCENARIOS = [
  ["trusted-recipient-clean-pass", "pass", (owner) => {
    const shop = genAddress();
    return { input: base(owner, shop, [trustedOf(shop)]), check: verdictIs("pass") };
  }],
  ["saved-contact-clean-pass", "pass", (owner) => {
    const friend = genAddress();
    const saved = { ...trustedOf(friend, "Saved friend"), source: "saved" };
    return { input: base(owner, friend, [saved]), check: verdictIs("pass") };
  }],
  ["lookalike-4plus4-with-dust-block", "block", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 4, 4);
    return { input: base(owner, fake, [trustedOf(shop)], { incoming: [dustTx(fake, owner, NOW - DAY + 4000)] }), check: verdictIs("block") };
  }],
  ["lookalike-3plus3-no-dust-block", "block", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 3, 3);
    return { input: base(owner, fake, [trustedOf(shop)]), check: verdictIs("block") };
  }],
  ["lookalike-3plus2-with-dust-block", "block", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 3, 2);
    return { input: base(owner, fake, [trustedOf(shop)], { incoming: [dustTx(fake, owner, NOW - DAY + 4000)] }), check: verdictIs("block") };
  }],
  ["lookalike-3plus2-no-dust-caution", "caution", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 3, 2);
    return { input: base(owner, fake, [trustedOf(shop)]), check: verdictIs("caution") };
  }],
  ["prefix-only-5-caution", "caution", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 5, 0);
    return { input: base(owner, fake, [trustedOf(shop)]), check: verdictIs("caution") };
  }],
  ["planted-dust-seconds-after-payment-block", "block", (owner) => {
    const shop = genAddress(); const stranger = genAddress();
    return { input: base(owner, stranger, [trustedOf(shop)], { incoming: [dustTx(stranger, owner, NOW - DAY + 4000)] }),
      check: (out) => out.verdict === "block" && out.checks.find((c) => c.id === "C2").status === "fail" };
  }],
  ["planted-dust-minutes-after-payment-block", "block", (owner) => {
    const shop = genAddress(); const stranger = genAddress();
    return { input: base(owner, stranger, [trustedOf(shop)], { incoming: [dustTx(stranger, owner, NOW - DAY + 37 * 60_000)] }),
      check: (out) => out.verdict === "block" && out.checks.find((c) => c.id === "C2").detail.includes("37 minutes") };
  }],
  ["planted-dust-hours-after-payment-block", "block", (owner) => {
    const shop = genAddress(); const stranger = genAddress();
    return { input: base(owner, stranger, [trustedOf(shop)], { incoming: [dustTx(stranger, owner, NOW - DAY + 5 * HOUR)] }), check: verdictIs("block") };
  }],
  ["zero-amount-planted-transfer-block", "block", (owner) => {
    const shop = genAddress(); const stranger = genAddress();
    const zero = { from: stranger, to: owner, symbol: "USDT", amount: 0, amountUsd: 0, timestamp: iso(NOW - DAY + 60_000) };
    return { input: base(owner, stranger, [trustedOf(shop)], { incoming: [zero] }), check: verdictIs("block") };
  }],
  ["fake-token-symbol-impostor-block", "block", (owner) => {
    const shop = genAddress(); const fakeMint = genAddress();
    const info = { mint: fakeMint, symbol: "USDC", name: "USD Coin", coingeckoCoinId: null, priceUsd: null, liquidityUsd: null, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 99 };
    return { input: base(owner, shop, [trustedOf(shop)], { mint: fakeMint, tokenInfo: info }),
      check: (out) => out.verdict === "block" && out.checks.find((c) => c.id === "C3").detail.includes(USDC_MINT) };
  }],
  ["real-usdc-duplicate-symbol-listed-pass", "pass", (owner) => {
    const shop = genAddress();
    return { input: base(owner, shop, [trustedOf(shop)]),
      check: (out) => out.verdict === "pass" && out.checks.find((c) => c.id === "C3").status === "pass" };
  }],
  ["real-usdt-duplicate-symbol-holder-caution", "caution", (owner) => {
    const shop = genAddress();
    return { input: base(owner, shop, [trustedOf(shop)], { mint: USDT_MINT, tokenInfo: usdtInfo }),
      check: (out) => out.verdict === "caution" && out.checks.find((c) => c.id === "C3").status === "pass" && out.checks.find((c) => c.id === "C6").status === "warn" };
  }],
  ["listed-longtail-symbol-collision-pass", "pass", (owner) => {
    const shop = genAddress(); const mintA = genAddress(); const mintB = genAddress();
    const canonical = [
      { id: "xyz-one-fixture", symbol: "XYZ", name: "XYZ One", solanaMint: mintA },
      { id: "xyz-two-fixture", symbol: "XYZ", name: "XYZ Two", solanaMint: mintB },
      ...canonicalDupes,
    ];
    const info = { mint: mintB, symbol: "XYZ", name: "XYZ Two", coingeckoCoinId: "xyz-two-fixture", priceUsd: 2.5, liquidityUsd: 500_000, mintAuthorityRevoked: true, freezeAuthorityRevoked: true, top10HoldersPct: 20 };
    return { input: base(owner, shop, [trustedOf(shop)], { mint: mintB, tokenInfo: info, canonical }), check: verdictIs("pass") };
  }],
  ["new-recipient-under-a-day-caution", "caution", (owner) => {
    const shop = genAddress(); const fresh = genAddress();
    const stats = { address: fresh, firstSeenAt: iso(NOW - 2 * HOUR), receivedNonDustCount: 1, sentCount: 0, sentToDistinctCount: 0, onlyTinySends: false };
    return { input: base(owner, fresh, [trustedOf(shop)], { recipientStats: stats }), check: verdictIs("caution") };
  }],
  ["recipient-never-received-caution", "caution", (owner) => {
    const shop = genAddress(); const fresh = genAddress();
    const stats = { address: fresh, firstSeenAt: iso(NOW - 30 * DAY), receivedNonDustCount: 0, sentCount: 0, sentToDistinctCount: 0, onlyTinySends: false };
    return { input: base(owner, fresh, [trustedOf(shop)], { recipientStats: stats }), check: verdictIs("caution") };
  }],
  ["scam-pattern-only-tiny-sends-block", "block", (owner) => {
    const shop = genAddress(); const scammer = genAddress();
    const stats = { address: scammer, firstSeenAt: iso(NOW - 10 * DAY), receivedNonDustCount: 0, sentCount: 400, sentToDistinctCount: 380, onlyTinySends: true };
    return { input: base(owner, scammer, [trustedOf(shop)], { recipientStats: stats }), check: verdictIs("block") };
  }],
  ["old-recipient-first-payment-pass", "pass", (owner) => {
    const shop = genAddress(); const landlord = genAddress();
    return { input: base(owner, landlord, [trustedOf(shop)]), check: verdictIs("pass") };
  }],
  ["large-first-payment-caution", "caution", (owner) => {
    const shop = genAddress(); const landlord = genAddress();
    return { input: base(owner, landlord, [trustedOf(shop)], { amount: 5000 }), check: verdictIs("caution") };
  }],
  ["empty-history-no-trusted-caution", "caution", (owner) => {
    const recipient = genAddress();
    return { input: base(owner, recipient, [], { historyAvailable: false, outgoingToTrusted: [] }), check: verdictIs("caution") };
  }],
  ["multiple-trusted-closest-match-block", "block", (owner) => {
    const a = genAddress(); const b = genAddress(); const c = genAddress();
    const fake = lookalikeOf(b, 4, 4);
    return { input: base(owner, fake, [trustedOf(a, "A"), trustedOf(b, "B"), trustedOf(c, "C")]),
      check: (out) => out.verdict === "block" && out.lookalike?.trusted.address === b };
  }],
  ["risky-nonstable-token-caution", "caution", (owner) => {
    const shop = genAddress(); const mint = genAddress();
    const info = { mint, symbol: "MOON", name: "Moon Fixture", coingeckoCoinId: "moon-fixture", priceUsd: 0.5, liquidityUsd: 2_000, mintAuthorityRevoked: false, freezeAuthorityRevoked: false, top10HoldersPct: 80 };
    const canonical = [{ id: "moon-fixture", symbol: "MOON", name: "Moon Fixture", solanaMint: mint }, ...canonicalDupes];
    return { input: base(owner, shop, [trustedOf(shop)], { mint, tokenInfo: info, canonical }), check: verdictIs("caution") };
  }],
  ["unpriced-unknown-token-caution", "caution", (owner) => {
    const shop = genAddress(); const mint = genAddress();
    const info = { mint, symbol: "ZZZQ", name: "Unknown Fixture", coingeckoCoinId: null, priceUsd: null, liquidityUsd: null, mintAuthorityRevoked: null, freezeAuthorityRevoked: null, top10HoldersPct: null };
    return { input: base(owner, shop, [trustedOf(shop)], { mint, tokenInfo: info }), check: verdictIs("caution") };
  }],
  ["scan-lookalike-fake-token-trusted", "scan:1-lookalike-1-fake-1-trusted", (owner) => {
    const shop = genAddress(); const fake = lookalikeOf(shop, 3, 2); const fakeMint = genAddress();
    return {
      scan: () => scanWallet({
        owner, windowDays: 90,
        incoming: [dustTx(fake, owner, NOW - DAY + 4000)],
        outgoing: [paidTx(owner, shop)],
        heldTokens: [
          { mint: USDT_MINT, symbol: "USDT", name: "Tether", amount: 10 },
          { mint: fakeMint, symbol: "USDC", name: "USD Coin", amount: 1000 },
        ],
        tokenInfos: new Map([[USDT_MINT, usdtInfo]]),
        canonical: canonicalDupes, historyAvailable: true,
      }),
      check: (out) => out.lookalikes.length === 1 && out.fakeTokens.length === 1
        && out.trustedContacts.length === 1 && out.heldTokens.length === 2
        && out.lookalikes[0].pretendsToBe.address === shop,
    };
  }],
];

const WALLETS_PER_SCENARIO = 4;
const results = [];
const failures = [];
let walletIndex = 0;
for (const [name, expected, build] of SCENARIOS) {
  let passed = 0;
  const actuals = {};
  for (let i = 0; i < WALLETS_PER_SCENARIO; i++) {
    const owner = genAddress();
    walletIndex++;
    const built = build(owner);
    const out = built.scan ? built.scan() : runChecks(built.input);
    const actual = built.scan ? `scan:${out.lookalikes.length}-lookalike-${out.fakeTokens.length}-fake-${out.trustedContacts.length}-trusted` : out.verdict;
    actuals[actual] = (actuals[actual] ?? 0) + 1;
    let ok = false;
    try { ok = built.check(out) === true; } catch { ok = false; }
    if (ok) passed++;
    else failures.push({ wallet: walletIndex, owner, scenario: name, expected, actual });
  }
  results.push({ scenario: name, wallets: WALLETS_PER_SCENARIO, expected, actuals, passed, failed: WALLETS_PER_SCENARIO - passed });
}

// Auxiliary edge checks (not counted in the 100 wallets).
const invalidSamples = ["", "short", "0OIl-not-base58-address-padding-padding12", "A".repeat(45), "has space in the middle of this address ok"];
const auxiliary = {
  invalidAddressesRejected: invalidSamples.filter((a) => !isValidAddress(a)).length,
  invalidAddressesTotal: invalidSamples.length,
  generatedAddressesValidNote: "all 100 generated owner addresses are 44-char base58 fixtures",
  amountAboveBalance: "web logic (apps/web/src/lib/balance.ts isInsufficient), covered by the web unit tests, not core; unknown balance never blocks by design, simulation and the wallet stay the final guard",
};

// Optional sampled live checks: a handful of calls only, never a hammering.
async function liveSample() {
  const baseUrl = "https://safesend.verdiktlabs.site";
  const out = [];
  const get = async (path) => { const r = await fetch(baseUrl + path); return { status: r.status, body: await r.json().catch(() => null) }; };
  const post = async (path, body) => {
    const r = await fetch(baseUrl + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const health = await get("/api/health");
  out.push({ check: "live health", status: health.status, ok: health.body?.ok === true && health.body?.coingecko === true && health.body?.demo === false, detail: health.body });
  const usdc = await get(`/api/token?mint=${USDC_MINT}`);
  const c3 = usdc.body?.checks?.find((c) => c.id === "C3");
  out.push({ check: "live real USDC token", status: usdc.status, ok: c3?.status === "pass", detail: { symbol: usdc.body?.symbol, c3: c3?.status, title: c3?.title } });
  const emptyWallet = genAddress();
  const scan = await post("/api/scan", { address: emptyWallet });
  out.push({ check: "live scan of a fresh empty generated wallet", status: scan.status,
    ok: scan.body?.lookalikes?.length === 0 && scan.body?.trustedContacts?.length === 0,
    detail: { historyAvailable: scan.body?.historyAvailable, lookalikes: scan.body?.lookalikes?.length, trusted: scan.body?.trustedContacts?.length, held: scan.body?.heldTokens?.length } });
  return out;
}

const totalWallets = results.reduce((s, r) => s + r.wallets, 0);
const totalPassed = results.reduce((s, r) => s + r.passed, 0);
const summary = {
  generatedAt: iso(Date.now()),
  seed: SEED,
  labelling: "100 distinct generated Solana addresses as synthetic scenario wallets. Not 100 real users, not funded mainnet wallets, no funds moved. Real mainnet proof remains the Me / Ada's Shop / lookalike demo.",
  totalWallets, totalPassed, totalFailed: totalWallets - totalPassed,
  scenarios: results, failures, auxiliary,
};
if (process.argv.includes("--live")) summary.liveSample = await liveSample();

const outPath = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "feedback-100-wallets.json");
writeFileSync(outPath, JSON.stringify(summary, null, 2) + "\n");
console.log(`wallets=${totalWallets} passed=${totalPassed} failed=${totalWallets - totalPassed} scenarios=${results.length}`);
for (const r of results) console.log(`${r.passed}/${r.wallets} ${r.scenario} expected=${r.expected} actual=${JSON.stringify(r.actuals)}`);
if (summary.liveSample) for (const l of summary.liveSample) console.log(`live ${l.ok ? "ok" : "NOT-OK"} ${l.check} status=${l.status} ${JSON.stringify(l.detail)}`);
console.log(`wrote ${outPath}`);
if (totalWallets !== 100 || failures.length > 0) process.exitCode = 1;
