import { useState } from "react";
import { isValidAddress } from "@safe-send/core";
import { formatUsd, runScan, shortAddress, type ScanResponse } from "../lib/api";
import { formatTokenAmount } from "../lib/balance";
import { hideToken, loadBlocklist, loadContacts, loadHiddenTokens } from "../lib/store";
import { AddressLine } from "../components/AddressCompare";

export function ScanPage({ owner, onCheckFromWallet }: { owner?: string; onCheckFromWallet?: (address: string) => void }) {
  const [address, setAddress] = useState(owner ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [demo, setDemo] = useState(false);
  const [hidden, setHidden] = useState<string[]>(() => loadHiddenTokens());
  const [blocklist, setBlocklist] = useState<string[]>(() => loadBlocklist());
  const [marked, setMarked] = useState("");
  const [savedContacts] = useState(() => loadContacts());
  /** History knows addresses, not names; saved contacts fill in the names. */
  const nameFor = (address: string) => savedContacts.find((c) => c.address === address)?.name;

  async function doScan(addr: string, useDemo = false) {
    setError("");
    setMarked("");
    setLoading(true);
    try {
      const res = await runScan({ address: addr, demo: useDemo });
      setResult(res);
      setDemo(useDemo);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  function onScan() {
    if (!isValidAddress(address)) {
      setError("That does not look like a Solana address. Paste the full address.");
      return;
    }
    void doScan(address);
  }

  const lookalikes = (result?.lookalikes ?? []).filter((l) => !blocklist.includes(l.address));
  const fakeTokens = (result?.fakeTokens ?? []).filter((t) => !hidden.includes(t.mint));
  const heldTokens = result?.heldTokens ?? [];
  const pricedTotal = heldTokens.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0);
  const hasPriced = heldTokens.some((t) => t.valueUsd !== null);

  return (
    <div>
      <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em", margin: "8px 0" }}>Wallet scan</h1>
      <p style={{ color: "var(--text-2)" }}>We read your last 90 days of transfers and flagged what's trying to trick you.</p>

      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <label htmlFor="scan-address">Scan any Solana address (read-only)</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input id="scan-address" className="input mono" style={{ flex: 1, minWidth: 260 }} value={address} onChange={(e) => setAddress(e.target.value.trim())} placeholder="Paste a wallet address" />
          <button className="btn btn-primary" type="button" onClick={onScan} disabled={loading}>{loading ? "Scanning…" : "Scan"}</button>
          <button className="btn-ghost btn" type="button" onClick={() => { setAddress("MeM7QkR2tYx9wZs4BnC8dF5gHjL3vA6pQ2wE"); void doScan("MeM7QkR2tYx9wZs4BnC8dF5gHjL3vA6pQ2wE", true); }}>Try the demo</button>
          {result && <button className="btn-ghost btn" type="button" onClick={() => void doScan(address, demo)}>Scan again</button>}
        </div>
        {loading && <p className="steps">Reading your history… Checking tokens with CoinGecko… Comparing addresses…</p>}
        {error && (
          <div>
            <p role="alert" style={{ color: "var(--danger)", fontWeight: 700 }}>{error}</p>
            <p><button className="btn-ghost btn" type="button" onClick={onScan} disabled={loading}>Try again</button></p>
          </div>
        )}
        {marked && <p style={{ color: "var(--green)", fontWeight: 700 }}>{marked}</p>}
        {demo && <p style={{ color: "var(--muted)", fontSize: 14 }}>Demo data — not a real poisoning case.</p>}
        {result && !result.historyAvailable && <p style={{ color: "var(--warn-text)", fontWeight: 700 }}>History could not be read. {result.historyNote ?? ""}</p>}
      </div>

      {!result && !loading && !error && (
        <div className="card" style={{ padding: 32, marginTop: 20, textAlign: "center" }}>
          <img src="/mark.svg" alt="" width="48" height="48" style={{ color: "var(--text)", display: "block", margin: "0 auto" }} />
          <p style={{ fontWeight: 700 }}>No scan yet.</p>
          <p style={{ color: "var(--muted)" }}>Paste a wallet address above to check its last 90 days, or try the demo to see what a poisoned history looks like. Scanning is read-only — nothing is sent.</p>
        </div>
      )}

      {result && (
        <div>
          {!demo && onCheckFromWallet && (
            <div className="card" style={{ padding: 16, marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-2)" }}>
                Check a payment as if from <span className="mono">{shortAddress(result.address)}</span>, read only.
                No wallet connection needed, and nothing can be signed as this address.
              </span>
              <button className="btn btn-primary" type="button" onClick={() => onCheckFromWallet(result.address)}>
                Check a payment from this wallet
              </button>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 20 }}>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "var(--danger)" }}>{lookalikes.length}</div>
              <div>Lookalike addresses</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "var(--warn-text)" }}>{fakeTokens.length}</div>
              <div>Fake tokens</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "var(--green)" }}>{result.trustedContacts.length}</div>
              <div>Trusted contacts</div>
            </div>
          </div>

          {heldTokens.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <h2>Tokens in this wallet</h2>
              <p style={{ color: "var(--muted)" }}>
                Balances read from Solana, valued with CoinGecko prices where CoinGecko knows the token.
                {hasPriced && <> Priced total: <strong className="mono">{formatUsd(pricedTotal)}</strong>.</>}
                {demo && " Demo data."}
              </p>
              <div className="table-wrap card">
                <table>
                  <thead><tr><th>Token</th><th>Balance</th><th>Value</th></tr></thead>
                  <tbody>
                    {heldTokens.map((t) => (
                      <tr key={t.mint}>
                        <td>
                          <strong>{t.symbol ?? "Unknown token"}</strong>
                          {t.name && t.name !== t.symbol ? <><br /><span style={{ color: "var(--muted)", fontSize: 13 }}>{t.name}</span></> : null}
                          <br /><span className="addr" style={{ fontSize: 12 }}>{shortAddress(t.mint)}</span>
                        </td>
                        <td className="mono">{formatTokenAmount(t.amount)}{t.symbol ? ` ${t.symbol}` : ""}</td>
                        <td className="mono">{t.valueUsd !== null ? formatUsd(t.valueUsd) : "No CoinGecko price"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {lookalikes.length === 0 && fakeTokens.length === 0 ? (
            <div className="card" style={{ padding: 32, marginTop: 20, textAlign: "center" }}>
              <img src="/mark.svg" alt="" width="48" height="48" style={{ color: "var(--text)", display: "block", margin: "0 auto" }} />
              <p style={{ fontWeight: 700 }}>Nothing suspicious found in the last 90 days.</p>
              <p style={{ color: "var(--muted)" }}>That does not mean the wallet is safe forever — check again before you send.</p>
            </div>
          ) : (
            <>
              {lookalikes.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h2>Lookalike addresses in your history</h2>
                  <div className="table-wrap card">
                    <table>
                      <thead><tr><th>Address</th><th>Pretends to be</th><th>Appeared</th><th></th></tr></thead>
                      <tbody>
                        {lookalikes.map((l) => (
                          <tr key={l.address}>
                            <td><AddressLine address={l.address} other={l.pretendsToBe.address} /></td>
                            <td>{l.pretendsToBe.name ?? nameFor(l.pretendsToBe.address) ?? shortAddress(l.pretendsToBe.address)}</td>
                            <td>{l.appearedAt ? `${l.appearedAt.slice(0, 10)} · ${l.dustAmount ?? ""} ${l.dustSymbol ?? ""} dust` : "—"}</td>
                            <td><button className="btn-ghost btn" type="button" onClick={() => { const next = [...blocklist, l.address]; try { localStorage.setItem("safesend-blocklist", JSON.stringify(next)); } catch { /* ignore */ } setBlocklist(next); setMarked(`Marked ${shortAddress(l.address)} as a scam. It will not show in scans again.`); }}>Mark as scam</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {fakeTokens.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h2>Tokens pretending to be real</h2>
                  <div className="table-wrap card">
                    <table>
                      <thead><tr><th>Shows as</th><th>Token address</th><th>CoinGecko says</th><th></th></tr></thead>
                      <tbody>
                        {fakeTokens.map((t) => (
                          <tr key={t.mint}>
                            <td><strong>{t.showsAs}</strong></td>
                            <td><span className="addr">{shortAddress(t.mint)}</span></td>
                            <td>
                              {t.reason}
                              {(t.riskFlags?.length ?? 0) > 0 && (
                                <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "var(--text-2)" }}>
                                  {t.riskFlags!.map((f) => <li key={f}>{f}.</li>)}
                                </ul>
                              )}
                            </td>
                            <td><button className="btn-ghost btn" type="button" onClick={() => setHidden(hideToken(t.mint))}>Hide it</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p style={{ color: "var(--muted)" }}>Never open links or "claim" anything a fake token points to. Hiding it is safe and costs nothing.</p>
                </div>
              )}
            </>
          )}

          {result.trustedContacts.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <h2>People you have paid</h2>
              <p style={{ color: "var(--muted)" }}>These are the addresses checks compare against. A payment to one of these is what makes a copy of it dangerous.</p>
              <div className="table-wrap card">
                <table>
                  <thead><tr><th>Address</th><th>Last paid</th></tr></thead>
                  <tbody>
                    {result.trustedContacts.map((c) => (
                      <tr key={c.address}>
                        <td>{(c.name ?? nameFor(c.address)) ? <><strong>{c.name ?? nameFor(c.address)}</strong><br /></> : null}<span className="addr">{shortAddress(c.address)}</span></td>
                        <td>{c.lastPaidAt ? c.lastPaidAt.slice(0, 10) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
