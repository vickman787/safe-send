import { highlightSegments } from "@safe-send/core";

export function AddressLine({ address, other, good }: { address: string; other?: string; good?: boolean }) {
  if (!other) return <span className="addr">{address}</span>;
  const seg = highlightSegments(address, other);
  return (
    <span className="addr">
      <span className={good ? "hl-good" : ""}>{seg.prefix}</span>
      <span className={good ? "hl-good" : "hl-bad"}>{seg.middle}</span>
      <span className={good ? "hl-good" : ""}>{seg.suffix}</span>
    </span>
  );
}

export function StatusIcon({ status }: { status: "pass" | "warn" | "fail" }) {
  const cls = status === "pass" ? "status-pass" : status === "fail" ? "status-fail" : "status-warn";
  const mark = status === "pass" ? "✓" : status === "fail" ? "✕" : "!";
  return <span className={`status-icon ${cls}`} aria-hidden="true">{mark}</span>;
}
