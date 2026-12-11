import { useEffect, useMemo, useState } from "react";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletModalProvider, WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter, SolflareWalletAdapter } from "@solana/wallet-adapter-wallets";
import { CheckPage } from "./pages/CheckPage";
import { ScanPage } from "./pages/ScanPage";
import { ContactsPage } from "./pages/ContactsPage";
import { applyTheme, initialTheme, type Theme } from "./lib/theme";
import { shortAddress } from "./lib/api";

type Page = "check" | "scan" | "contacts";

function Shell() {
  const { publicKey, disconnect } = useWallet();
  const [page, setPage] = useState<Page>("check");
  const [theme, setTheme] = useState<Theme>(() => initialTheme());
  // Read-only "checking as" owner from a wallet scan (judge path, fix 2).
  // No wallet is connected and nothing can be signed as this address; it
  // only tells the checks whose payment history to compare against.
  const [readOnlyOwner, setReadOnlyOwner] = useState<string | undefined>(undefined);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const owner = publicKey?.toBase58();

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "12px 32px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <a href="#" onClick={(e) => { e.preventDefault(); setPage("check"); }} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--text)" }}>
            <img src="/mark.svg" alt="Safe Send logo" width="30" height="30" style={{ color: "var(--text)" }} />
            <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.03em" }}>Safe Send</span>
          </a>
          <nav style={{ display: "flex", gap: 4 }} aria-label="Main">
            <a href="#" className={`nav-link${page === "check" ? " active" : ""}`} onClick={(e) => { e.preventDefault(); setPage("check"); }}>Check</a>
            <a href="#" className={`nav-link${page === "scan" ? " active" : ""}`} onClick={(e) => { e.preventDefault(); setPage("scan"); }}>Scan wallet</a>
            <a href="#" className={`nav-link${page === "contacts" ? " active" : ""}`} onClick={(e) => { e.preventDefault(); setPage("contacts"); }}>Contacts</a>
          </nav>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <span className="pill"><span className="dot" /> Solana</span>
            <button className="btn-ghost btn" type="button" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? "☀ Light" : "☾ Dark"}
            </button>
            {owner ? (
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="mono" style={{ fontSize: 14 }}>{shortAddress(owner)}</span>
                <button className="btn-ghost btn" type="button" onClick={() => void disconnect()}>Disconnect</button>
              </span>
            ) : (
              <WalletMultiButton />
            )}
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 32px", width: "100%", boxSizing: "border-box", flex: 1 }}>
        {page === "check" && (
          <CheckPage owner={owner} readOnlyOwner={readOnlyOwner}
            onClearReadOnlyOwner={() => setReadOnlyOwner(undefined)}
            onScan={() => setPage("scan")} />
        )}
        {page === "scan" && (
          <ScanPage owner={owner}
            onCheckFromWallet={(address) => { setReadOnlyOwner(address); setPage("check"); }} />
        )}
        {page === "contacts" && <ContactsPage />}
      </main>

      <footer style={{ background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "18px 32px", color: "var(--muted)", fontSize: 14, display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "space-between" }}>
          <span>Safe Send never holds your funds. Your wallet signs every transaction.</span>
          <span>Token prices and data by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a></span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint="https://api.mainnet-beta.solana.com">
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <Shell />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
