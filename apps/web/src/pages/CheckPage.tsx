import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { isValidAddress } from "@safe-send/core";
import { formatUsd, KNOWN_TOKENS, lookupToken, runCheck, shortAddress, type CheckResponse } from "../lib/api";
import { balanceOfMint, formatTokenAmount, isInsufficient } from "../lib/balance";
import { buildTransfer, formatSol, simulateTransfer, type SendPlan, type SimulationResult } from "../lib/send";
import { addRecentCheck, loadContacts, loadRecentChecks, reportAddress, saveContact, type RecentCheck, type SavedContact } from "../lib/store";
import { AddressLine, StatusIcon } from "../components/AddressCompare";
import { CheckList } from "../components/CheckList";

const STEPS = ["Reading your history…", "Checking the token with CoinGecko…", "Comparing addresses…"];
const SOL_MINT = "So11111111111111111111111111111111111111112";

interface WalletToken {
  mint: string;
  symbol: string | null;
  amount: number;
  fake: boolean;
}

export function CheckPage({ owner, readOnlyOwner, onClearReadOnlyOwner, onScan }: {
  owner?: string;
  /** Read-only owner from a wallet scan (judge path): history comparison
   *  only, never signing. A connected wallet takes precedence. */
  readOnlyOwner?: string;
  onClearReadOnlyOwner?: () => void;
  onScan: () => void;
}) {
  const [recipient, setRecipient] = useState("");
  const [mint, setMint] = useState(KNOWN_TOKENS[0].mint);
  const [customMint, setCustomMint] = useState("");
  const [amount, setAmount] = useState("10");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [demo, setDemo] = useState(false);
  const [reported, setReported] = useState(false);
  const [saved, setSaved] = useState(false);
  const [contacts, setContacts] = useState<SavedContact[]>(() => loadContacts());
  const [recent, setRecent] = useState<RecentCheck[]>(() => loadRecentChecks());
  const [walletTokens, setWalletTokens] = useState<WalletToken[] | null>(null);
  const [priceNote, setPriceNote] = useState("");
  const [solBalance, setSolBalance] = useState<number | null>(null);
  const [tokenBalanceRows, setTokenBalanceRows] = useState<{ mint: string; amount: number }[] | null>(null);
  const [balanceError, setBalanceError] = useState(false);
  const [checkAs, setCheckAs] = useState(readOnlyOwner ?? "");
  const { connection } = useConnection();

  useEffect(() => {
    setCheckAs(readOnlyOwner ?? "");
  }, [readOnlyOwner]);

  const checkAsTrimmed = checkAs.trim();
  const checkAsValid = checkAsTrimmed !== "" && isValidAddress(checkAsTrimmed);
  // Whose history the checks compare against: the connected wallet when
  // there is one, otherwise the read-only "checking as" address.
  const checkOwner = owner ?? (checkAsValid ? checkAsTrimmed : undefined);
  const checkingAsReadOnly = !owner && checkAsValid ? checkAsTrimmed : undefined;

  const effectiveMint = mint === "custom" ? customMint : mint;
  const selectedSymbol = KNOWN_TOKENS.find((t) => t.mint === effectiveMint)?.symbol
    ?? walletTokens?.find((t) => t.mint === effectiveMint)?.symbol
    ?? "tokens";
  const selectedBalance: number | null = !owner
    ? null
    : effectiveMint === SOL_MINT
      ? solBalance
      : tokenBalanceRows === null
        ? null
        : isValidAddress(effectiveMint)
          ? balanceOfMint(tokenBalanceRows, effectiveMint)
          : null;
  const insufficient = isInsufficient(Number(amount), selectedBalance);
  const balanceLabel = selectedBalance !== null
    ? `${formatTokenAmount(selectedBalance)} ${selectedSymbol}`
    : null;

  useEffect(() => {
    if (!owner) {
      setWalletTokens(null);
      setSolBalance(null);
      setTokenBalanceRows(null);
      setBalanceError(false);
      return;
    }
    let cancelled = false;
    setBalanceError(false);
    (async () => {
      try {
        const ownerKey = new PublicKey(owner);
        const [lamports, accounts] = await Promise.all([
          connection.getBalance(ownerKey, "confirmed"),
          connection.getParsedTokenAccountsByOwner(ownerKey, { programId: TOKEN_PROGRAM_ID }),
        ]);
        if (cancelled) return;
        setSolBalance(lamports / 1e9);
        const allRows = accounts.value.map((a) => {
          const info = a.account.data.parsed.info;
          return { mint: info.mint as string, amount: Number(info.tokenAmount.uiAmount ?? 0) };
        });
        setTokenBalanceRows(allRows);
        const rows: WalletToken[] = [];
        for (const r of allRows.slice(0, 12)) {
          if (r.amount <= 0) continue;
          let symbol: string | null = null;
          let fake = false;
          try {
            const t = await lookupToken(r.mint);
            symbol = t.symbol;
            fake = t.checks.some((c) => c.id === "C3" && c.status === "fail");
          } catch {
            symbol = null;
          }
          if (!cancelled) rows.push({ mint: r.mint, symbol, amount: r.amount, fake });
        }
        if (!cancelled) {
          rows.sort((a, b) => Number(a.fake) - Number(b.fake));
          setWalletTokens(rows);
        }
      } catch {
        if (!cancelled) {
          setWalletTokens([]);
          setBalanceError(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [owner, connection]);

  useEffect(() => {
    if (!loading) return;
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => {
    if (!effectiveMint || !isValidAddress(effectiveMint)) {
      setPriceNote("");
      return;
    }
    lookupToken(effectiveMint)
      .then((t) => setPriceNote(t.priceUsd !== null ? `≈ ${formatUsd(Number(amount || 0) * t.priceUsd)} · price from CoinGecko` : ""))
      .catch(() => setPriceNote(""));
  }, [effectiveMint, amount]);

  async function doCheck(recipientAddress: string, useDemo = false) {
    setError("");
    setResult(null);
    setReported(false);
    setSaved(false);
    setLoading(true);
    setStep(0);
    try {
      const res = await runCheck({
        owner: useDemo ? undefined : checkOwner,
        recipient: recipientAddress,
        mint: useDemo ? "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" : effectiveMint,
        amount: useDemo ? 10 : Number(amount),
        currency,
        demo: useDemo,
      });
      setResult(res);
      setDemo(useDemo);
      const summary = res.verdict === "block" ? "Blocked · lookalike address" : res.verdict === "caution" ? "Caution · check the warnings" : "Passed · safe to send";
      setRecent(addRecentCheck({
        id: `${Date.now()}`, at: new Date().toISOString(), verdict: res.verdict,
        recipient: recipientAddress, recipientName: res.trustedMatch?.name ?? res.lookalike?.trusted.name, summary,
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  function onRun() {
    if (!isValidAddress(recipient)) {
      setError("That does not look like a Solana address. Paste the full address.");
      return;
    }
    if (!isValidAddress(effectiveMint)) {
      setError("That does not look like a token address.");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!owner && checkAsTrimmed !== "" && !checkAsValid) {
      setError("That check-as address does not look like a Solana address. Paste the full address, or clear it.");
      return;
    }
    void doCheck(recipient);
  }

  function onDemo() {
    setRecipient("Ada5PmQ8r2TzYw1xCv4BnM7kF3gHjL9sD6v9p");
    void doCheck("Ada5PmQ8r2TzYw1xCv4BnM7kF3gHjL9sD6v9p", true);
  }

  if (result) {
    return <ResultView result={result} demo={demo} recipient={recipient} mint={effectiveMint} amount={amount} currency={currency} contacts={contacts}
      checkingAs={demo ? undefined : checkingAsReadOnly}
      insufficient={demo ? false : insufficient} balanceLabel={demo ? null : balanceLabel} solBalance={demo ? null : solBalance}
      onBack={() => setResult(null)}
      onSendInstead={(addr) => { setRecipient(addr); setResult(null); void doCheck(addr); }}
      onReport={() => { reportAddress(recipient); setReported(true); }}
      reported={reported}
      onSaveContact={() => { setContacts(saveContact({ address: recipient, name: result.trustedMatch?.name ?? shortAddress(recipient), lastPaidAt: new Date().toISOString() })); setSaved(true); }}
      onSent={() => { setRecent(addRecentCheck({ id: `${Date.now()}`, at: new Date().toISOString(), verdict: "pass", recipient, recipientName: result.trustedMatch?.name ?? result.lookalike?.trusted.name, summary: `Sent · ${result.trustedMatch?.name ?? shortAddress(recipient)}` })); }}
      saved={saved} />;
  }

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24, alignItems: "start" }}>
        <div>
          <h1 style={{ fontSize: 48, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1, margin: "8px 0 16px" }}>Check before you send.</h1>
          <p style={{ color: "var(--text-2)", fontSize: 18 }}>Scammers plant lookalike addresses and fake tokens in your wallet history. Safe Send checks the whole address and the token before you sign.</p>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 10, marginTop: 20 }}>
            {[
              "Every character of the address, compared with people you've paid before",
              "The token is the real one, matched against CoinGecko's verified token data",
              "The value in plain money, so you see exactly what you're sending",
            ].map((t) => (
              <li key={t} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}><StatusIcon status="pass" /><span><strong>{t.split(",")[0]}</strong>{t.includes(",") ? t.slice(t.indexOf(",")) : ""}</span></li>
            ))}
          </ul>
          <p style={{ marginTop: 20 }}>
            <button className="btn-ghost btn" type="button" onClick={onDemo}>Try the demo — see a real block</button>
          </p>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>Demo data — not a real poisoning case. The demo shows what a block looks like.</p>
        </div>

        <div className="card" style={{ padding: 22 }}>
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="recipient">Sending to</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="recipient" className="input mono" value={recipient} onChange={(e) => setRecipient(e.target.value.trim())} placeholder="Paste the full address" autoComplete="off" />
              <button className="btn-ghost btn" type="button" onClick={async () => { try { const t = await navigator.clipboard.readText(); if (t) setRecipient(t.trim()); } catch { /* clipboard unavailable */ } }}>Paste</button>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <div>
              <label htmlFor="token">Token</label>
              <select id="token" className="input" value={mint} onChange={(e) => setMint(e.target.value)}>
                {KNOWN_TOKENS.map((t) => <option key={t.mint} value={t.mint}>{t.symbol}</option>)}
                {walletTokens?.filter((t) => !KNOWN_TOKENS.some((k) => k.mint === t.mint)).map((t) => (
                  <option key={t.mint} value={t.mint}>{t.symbol ?? shortAddress(t.mint)}{t.fake ? " — fake token" : ""} ({t.amount})</option>
                ))}
                <option value="custom">Other…</option>
              </select>
              {mint === "custom" && (
                <input className="input mono" style={{ marginTop: 8 }} value={customMint} onChange={(e) => setCustomMint(e.target.value.trim())} placeholder="Paste the token address" />
              )}
            </div>
            <div>
              <label htmlFor="amount">Amount</label>
              <input id="amount" className="input" type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
          </div>
          {owner && (
            <div style={{ marginBottom: 14, fontSize: 14 }}>
              {balanceError ? (
                <span style={{ color: "var(--muted)" }}>Balance could not be read right now. Checks still run, and your wallet will show the balance before you sign.</span>
              ) : selectedBalance === null || solBalance === null ? (
                <span style={{ color: "var(--muted)" }}>Reading your balance…</span>
              ) : (
                <span style={{ color: "var(--text-2)" }}>
                  Balance: <strong className="mono">{formatTokenAmount(selectedBalance)} {selectedSymbol}</strong>
                  {effectiveMint !== SOL_MINT && <> · <span className="mono">{formatTokenAmount(solBalance)} SOL</span> for fees</>}
                </span>
              )}
              {insufficient && balanceLabel && (
                <p role="alert" style={{ color: "var(--danger)", fontWeight: 700, margin: "8px 0 0" }}>
                  That is more than you have. You have {balanceLabel}, so this amount cannot be sent. You can still run the checks.
                  {effectiveMint === SOL_MINT && " Remember the network fee also comes out of your SOL."}
                </p>
              )}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
            <label htmlFor="currency" style={{ margin: 0 }}>Value in</label>
            <select id="currency" className="input" style={{ width: 110 }} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {["USD", "EUR", "GBP", "NGN"].map((c) => <option key={c}>{c}</option>)}
            </select>
            <span style={{ color: "var(--muted)" }}>{priceNote}</span>
          </div>
          {loading && (
            <ol className="steps" style={{ margin: "0 0 14px", paddingLeft: 18 }}>
              {STEPS.map((s, i) => <li key={s} style={{ fontWeight: i === step ? 700 : 400, color: i === step ? "var(--text)" : undefined }}>{s}</li>)}
            </ol>
          )}
          {error && <p role="alert" style={{ color: "var(--danger)", fontWeight: 700 }}>{error}</p>}
          <button className="btn btn-primary" style={{ width: "100%" }} type="button" onClick={onRun} disabled={loading}>
            {loading ? "Running checks…" : "Run checks"}
          </button>
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 0 }}>Nothing is sent until you approve it in your wallet.</p>
          {!owner && (
            <div style={{ marginTop: 14 }}>
              {checkingAsReadOnly ? (
                <p style={{ color: "var(--text-2)", fontSize: 14, margin: 0 }}>
                  Checking as <strong className="mono">{checkingAsReadOnly.slice(0, 4)}…{checkingAsReadOnly.slice(-3)}</strong> (read only).{" "}
                  Checks compare against this wallet's payment history. Nothing can be signed as this address.{" "}
                  <a href="#" onClick={(e) => { e.preventDefault(); setCheckAs(""); onClearReadOnlyOwner?.(); }}>change</a>
                </p>
              ) : (
                <>
                  <label htmlFor="check-as">Check as wallet (read only, optional)</label>
                  <input id="check-as" className="input mono" value={checkAs} onChange={(e) => setCheckAs(e.target.value.trim())} placeholder="Paste a wallet address to check as" autoComplete="off" />
                  <p style={{ color: "var(--muted)", fontSize: 14 }}>
                    Connect your wallet, or paste any wallet address here, so we can compare with people that wallet has paid.
                    Read only: nothing can be signed as this address. Without either, checks run against your saved contacts only.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>Recent checks</h2>
      {recent.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>No checks yet. Run one above, or try the demo.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {recent.map((r) => (
            <div key={r.id} className="card" style={{ padding: 16, display: "flex", gap: 10, alignItems: "flex-start" }}>
              <StatusIcon status={r.verdict === "block" ? "fail" : r.verdict === "caution" ? "warn" : "pass"} />
              <div>
                <strong>{r.summary}</strong>
                <div className="mono" style={{ fontSize: 13, color: "var(--muted)" }}>{r.recipientName ?? shortAddress(r.recipient)} · {r.at.slice(0, 10)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p style={{ marginTop: 16 }}><button className="btn-ghost btn" type="button" onClick={onScan}>Scan my wallet →</button></p>
    </div>
  );
}

type SendStage = "idle" | "building" | "simulating" | "ready" | "signing" | "sent" | "error";

/**
 * The send flow (spec §6): checks have already run before this renders.
 * Build, then simulate, then — only if simulation passes — ask the wallet to
 * sign. In demo mode nothing is ever signed: the fixture addresses are not
 * real, so the flow stops with a plain explanation.
 */
function SendFlow({ recipient, mint, amount, symbol, value, demo, recipientName, onSent, insufficient = false, balanceLabel = null }: {
  recipient: string; mint: string; amount: string; symbol: string; value: string; demo: boolean;
  recipientName?: string; onSent: (signature: string) => void;
  insufficient?: boolean; balanceLabel?: string | null;
}) {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();
  const [stage, setStage] = useState<SendStage>("idle");
  const [plan, setPlan] = useState<SendPlan | null>(null);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);
  const [signature, setSignature] = useState("");
  const [error, setError] = useState("");
  const [confirmNote, setConfirmNote] = useState("");

  async function start() {
    setError("");
    setConfirmNote("");
    if (demo) {
      setStage("error");
      setError("This is demo data, so nothing can be sent. The demo shows what a block looks like — a real send needs a real check on real addresses.");
      return;
    }
    if (!connected || !publicKey) {
      setStage("error");
      setError("Connect your wallet first, then send.");
      return;
    }
    if (insufficient) {
      setStage("error");
      setError(`That is more than you have${balanceLabel ? ` (${balanceLabel})` : ""}. Lower the amount, then check again. Nothing was sent.`);
      return;
    }
    const n = Number(amount);
    if (!n || n <= 0) {
      setStage("error");
      setError("Enter an amount greater than zero.");
      return;
    }
    setStage("building");
    try {
      const built = await buildTransfer({ connection, payer: publicKey, recipient, mint, amount: n });
      setPlan(built);
      setStage("simulating");
      const sim = await simulateTransfer(connection, built.transaction);
      setSimulation(sim);
      if (!sim.ok) {
        setStage("error");
        setError(sim.error ?? "The network refused this transaction. Nothing was sent.");
        return;
      }
      setStage("ready");
    } catch (e) {
      setStage("error");
      setError(e instanceof Error ? e.message : "Something went wrong. Try again in a moment.");
    }
  }

  async function sign() {
    if (!plan || !publicKey) return;
    setError("");
    setStage("signing");
    try {
      const sig = await sendTransaction(plan.transaction, connection);
      setSignature(sig);
      try {
        await connection.confirmTransaction(sig, "confirmed");
      } catch {
        setConfirmNote("Sent, but confirmation timed out. Check the Solscan link to see if it landed.");
      }
      setStage("sent");
      onSent(sig);
    } catch (e) {
      setStage("error");
      setError(e instanceof Error && /rejected|declined|denied/i.test(e.message)
        ? "You declined in your wallet. Nothing was sent."
        : (e instanceof Error ? e.message : "Something went wrong. Try again in a moment."));
    }
  }

  if (stage === "sent") {
    return (
      <div>
        <p style={{ color: "var(--green)", fontWeight: 800, fontSize: 18 }}>✓ Sent.</p>
        <p style={{ color: "var(--text-2)" }}>{amount} {symbol} sent to {recipientName ?? shortAddress(recipient)}.</p>
        {confirmNote && <p style={{ color: "var(--warn-text)" }}>{confirmNote}</p>}
        <p>Signature: <a className="mono" style={{ overflowWrap: "anywhere" }} href={`https://solscan.io/tx/${signature}`} target="_blank" rel="noreferrer">{shortAddress(signature)}</a></p>
        <p><a href={`https://solscan.io/tx/${signature}`} target="_blank" rel="noreferrer">See it on Solscan →</a></p>
      </div>
    );
  }

  return (
    <div>
      {stage === "idle" && (
        <>
          {insufficient ? (
            <p role="alert" style={{ color: "var(--danger)", fontWeight: 700 }}>
              That is more than you have{balanceLabel ? <> (<span className="mono">{balanceLabel}</span>)</> : null}. Lower the amount, then check again.
            </p>
          ) : (
            <p style={{ color: "var(--muted)", fontSize: 14 }}>Your wallet will show the same details to confirm.</p>
          )}
          <button className="btn btn-send" type="button" onClick={() => void start()} disabled={!connected || insufficient}>
            Sign and send in wallet
          </button>
          {!connected && <p style={{ color: "var(--muted)", fontSize: 14 }}>Connect your wallet to send.</p>}
        </>
      )}
      {(stage === "building" || stage === "simulating") && (
        <ol className="steps" style={{ margin: "0 0 14px", paddingLeft: 18 }}>
          <li style={{ fontWeight: stage === "building" ? 700 : 400 }}>Building the transaction…</li>
          <li style={{ fontWeight: stage === "simulating" ? 700 : 400 }}>Simulating it on Solana…</li>
          <li>Asking your wallet to sign…</li>
        </ol>
      )}
      {stage === "ready" && plan && simulation && (
        <div>
          <p style={{ color: "var(--green)", fontWeight: 700 }}>✓ Simulation passed. Nothing has been sent yet.</p>
          <p style={{ color: "var(--text-2)" }}>You're sending {amount} {symbol} (≈ {value}) to {recipientName ?? shortAddress(recipient)}.</p>
          {plan.needsAta && (
            <p style={{ color: "var(--text-2)" }}>The recipient has no {symbol} account yet, so one will be created for them. That costs {formatSol(plan.rentLamports)} in rent, paid by you, and it is refundable if the account is closed later.</p>
          )}
          <p style={{ color: "var(--text-2)" }}>Network fee: {simulation.feeLamports !== null ? `about ${formatSol(simulation.feeLamports)}` : "shown in your wallet"}.</p>
          <button className="btn btn-send" type="button" onClick={() => void sign()} disabled={insufficient}>Sign in wallet</button>
          <p><button className="btn-ghost btn" type="button" onClick={() => { setStage("idle"); setPlan(null); setSimulation(null); }}>Cancel</button></p>
        </div>
      )}
      {stage === "error" && error && (
        <div>
          <p role="alert" style={{ color: "var(--danger)", fontWeight: 700 }}>{error}</p>
          <p><button className="btn-ghost btn" type="button" onClick={() => { setStage("idle"); setError(""); }}>Try again</button></p>
        </div>
      )}
      {stage === "signing" && <p style={{ color: "var(--muted)" }}>Waiting for your wallet… Check the wallet window to approve or decline.</p>}
    </div>
  );
}

function ResultView({ result, demo, recipient, mint, amount, currency, contacts, onBack, onSendInstead, onReport, reported, onSaveContact, saved, onSent, insufficient = false, balanceLabel = null, solBalance = null, checkingAs }: {
  result: CheckResponse; demo: boolean; recipient: string; mint: string; amount: string; currency: string; contacts: SavedContact[];
  onBack: () => void; onSendInstead: (addr: string) => void; onReport: () => void; reported: boolean;
  onSaveContact: () => void; saved: boolean; onSent: (signature: string) => void;
  insufficient?: boolean; balanceLabel?: string | null; solBalance?: number | null;
  checkingAs?: string;
}) {
  const blocked = result.verdict === "block";
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const overrideReady = confirmText.trim() === `${recipient.slice(0, 6)}${recipient.slice(-6)}`;
  const trusted = result.lookalike?.trusted ?? result.trustedMatch;
  const symbol = result.token?.symbol ?? "tokens";
  const value = result.valueUsd !== undefined ? formatUsd(result.valueUsd) : "—";
  return (
    <div>
      {demo && <p style={{ color: "var(--muted)", fontSize: 14 }}>Demo data — not a real poisoning case.</p>}
      {checkingAs && (
        <p style={{ color: "var(--text-2)", fontSize: 14 }}>
          Checking as <strong className="mono">{checkingAs.slice(0, 4)}…{checkingAs.slice(-3)}</strong> (read only).
          This compares against that wallet's payment history. To actually send, connect your own wallet.
        </p>
      )}
      {blocked ? (
        <div className="banner banner-danger">
          <h2 style={{ fontSize: 28 }}>✕ Stop. This looks like a copied address.</h2>
          <p>It starts and ends like {trusted?.name ?? "an address you paid"}, but the middle is different. Scammers do this so you copy the wrong one from your history.</p>
        </div>
      ) : result.verdict === "caution" ? (
        <div className="banner" style={{ background: "var(--surface)", borderColor: "var(--warn-icon)" }}>
          <h2 style={{ fontSize: 28, color: "var(--warn-text)", margin: "0 0 6px" }}>! Check the warnings before you send.</h2>
          <p style={{ margin: 0, color: "var(--text-2)" }}>Nothing failed outright, but something below needs a look. Read the warnings before you decide.</p>
        </div>
      ) : (
        <div className="banner banner-success">
          <h2 style={{ fontSize: 28 }}>✓ All checks passed.</h2>
          <p>This is the same address you paid before, and the token is real {symbol}.</p>
        </div>
      )}

      {blocked && trusted && result.lookalike && (
        <div className="card" style={{ padding: 20, marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Compare the whole address</h3>
          <p><strong>You pasted</strong><br /><AddressLine address={recipient} other={trusted.address} /></p>
          <p><strong>{trusted.name ?? shortAddress(trusted.address)}{trusted.lastPaidAt ? ` · you paid on ${trusted.lastPaidAt.slice(0, 10)}` : ""}</strong><br /><AddressLine address={trusted.address} other={recipient} good /></p>
          <p>First {result.lookalike.prefixLen} and last {result.lookalike.suffixLen} characters match. The {Math.max(0, recipient.length - result.lookalike.prefixLen - result.lookalike.suffixLen)} in between don't.</p>
        </div>
      )}

      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>What we checked</h3>
        <CheckList checks={result.checks} />
        <details style={{ marginTop: 14 }}>
          <summary>Details</summary>
          <p style={{ color: "var(--muted)" }}>Verdict: {result.verdict}. {result.historyNote ?? ""} Slippage and risk scores shown here are computed by Safe Send, not by CoinGecko. Token prices and data by CoinGecko.</p>
        </details>
      </div>

      {!blocked && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginTop: 16 }}>
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>You're sending</h3>
            <p style={{ fontSize: 32, fontWeight: 800, margin: "4px 0" }}>{amount} {symbol}</p>
            <p style={{ color: "var(--text-2)" }}>≈ {value} ({currency})</p>
            {balanceLabel && (
              <p style={{ color: "var(--text-2)", fontSize: 14 }}>
                Your balance: <strong className="mono">{balanceLabel}</strong>
                {solBalance !== null && mint !== SOL_MINT && <> · <span className="mono">{formatTokenAmount(solBalance)} SOL</span> for fees</>}
              </p>
            )}
            <p>To: <strong>{trusted?.name ?? shortAddress(recipient)}</strong> <span className="mono">{shortAddress(recipient)}</span></p>
            {result.verdict === "caution" && (
              <p style={{ color: "var(--warn-text)", fontWeight: 700 }}>There are warnings above. Read them before you send.</p>
            )}
            <SendFlow recipient={recipient} mint={mint} amount={amount} symbol={symbol} value={value} demo={demo}
              recipientName={trusted?.name ?? shortAddress(recipient)} onSent={onSent}
              insufficient={insufficient} balanceLabel={balanceLabel} />
            {!saved && !contacts.some((c) => c.address === recipient) && (
              <p><button className="btn-ghost btn" type="button" onClick={onSaveContact}>Save as contact</button></p>
            )}
            {saved && <p style={{ color: "var(--green)", fontWeight: 700 }}>Saved as a contact.</p>}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
        {blocked && trusted && (
          <button className="btn btn-primary" type="button" onClick={() => onSendInstead(trusted.address)}>Send to {trusted.name ?? shortAddress(trusted.address)} instead</button>
        )}
        <button className="btn-ghost btn" type="button" onClick={onBack}>Cancel</button>
        {blocked && (
          <button className="btn btn-danger-text" type="button" onClick={onReport} disabled={reported}>{reported ? "Reported — saved to your blocklist" : "Report this address"}</button>
        )}
      </div>

      {blocked && (
        <div style={{ marginTop: 20 }}>
          {!overrideOpen ? (
            <p><button className="btn-ghost btn" type="button" onClick={() => setOverrideOpen(true)}>I understand the risk — send anyway</button></p>
          ) : (
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0 }}>Send anyway?</h3>
              <p style={{ color: "var(--text-2)" }}>This address failed the checks. If you are sure it is the right one — for example, you checked it with the person another way — type the first 6 and last 6 characters of the address to confirm. The same build, simulation and wallet signing still apply.</p>
              <label htmlFor="override-confirm">First 6 and last 6 characters, with nothing in between</label>
              <input id="override-confirm" className="input mono" value={confirmText} onChange={(e) => setConfirmText(e.target.value.trim())}
                placeholder={`${recipient.slice(0, 6)}${recipient.slice(-6)}`} autoComplete="off" />
              <p style={{ color: "var(--muted)", fontSize: 14 }}>Type: <span className="mono">{recipient.slice(0, 6)}{recipient.slice(-6)}</span></p>
              {overrideReady && (
                <SendFlow recipient={recipient} mint={mint} amount={amount} symbol={symbol} value={value} demo={demo}
                  recipientName={shortAddress(recipient)} onSent={onSent}
                  insufficient={insufficient} balanceLabel={balanceLabel} />
              )}
              <p><button className="btn-ghost btn" type="button" onClick={() => { setOverrideOpen(false); setConfirmText(""); }}>Never mind</button></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
