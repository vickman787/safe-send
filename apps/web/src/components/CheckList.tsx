import type { ApiCheck } from "../lib/api";
import { StatusIcon } from "./AddressCompare";

export function CheckList({ checks }: { checks: ApiCheck[] }) {
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
      {checks.map((c) => (
        <li key={c.id} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <StatusIcon status={c.status} />
          <div>
            <strong>{c.title}</strong>
            {c.id === "C6" && (
              <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 700, color: "var(--muted)", border: "1px solid var(--border)", borderRadius: 999, padding: "2px 8px" }}>Token risk</span>
            )}
            <div style={{ color: "var(--text-2)" }}>{c.detail}</div>
            {c.id === "C6" && c.status === "warn" && c.evidence.length > 0 && (
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "var(--text-2)" }}>
                {c.evidence.map((e) => <li key={e}>{e}.</li>)}
              </ul>
            )}
            {c.source === "coingecko" && <div style={{ fontSize: 13, color: "var(--muted)" }}>Verified by CoinGecko</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
