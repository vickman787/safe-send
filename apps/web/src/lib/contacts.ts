import { findLookalike, isValidAddress } from "@safe-send/core";
import type { SavedContact } from "./store";

export interface ImportFlag {
  name: string;
  address: string;
  resembles: string;
  rule: string;
}

export interface ImportResult {
  /** New contacts to save (flagged ones included — the user sees the flag). */
  contacts: SavedContact[];
  imported: number;
  skipped: number;
  flagged: ImportFlag[];
}

/**
 * Parse a contacts JSON file without touching storage, so the result can be
 * reported (how many imported, skipped, flagged) before anything is saved.
 * A row is skipped when it has no name, no valid address, or is a duplicate
 * of an existing contact or of a row earlier in the same file. A row is
 * flagged (but still imported) when it looks like an existing contact —
 * prefix>=4/suffix>=4, prefix>=3/suffix>=3, or prefix-only>=5 — so a copied
 * address smuggled into an import file is visible instead of silent.
 */
export function parseContactsImport(text: string, existing: SavedContact[]): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file could not be read as contacts. It is not valid JSON.");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("That file is not a contacts list. It should be a JSON list of contacts.");
  }
  const seen = new Set(existing.map((c) => c.address));
  const contacts: SavedContact[] = [];
  const flagged: ImportFlag[] = [];
  let skipped = 0;
  for (const row of parsed as Record<string, unknown>[]) {
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    const address = typeof row?.address === "string" ? row.address.trim() : "";
    if (!name || !isValidAddress(address) || seen.has(address)) {
      skipped += 1;
      continue;
    }
    seen.add(address);
    const trusted = [...existing, ...contacts].map((c) => ({ address: c.address, name: c.name, source: "saved" as const }));
    const match = findLookalike(address, trusted, false);
    if (match && (match.rule === "4+4" || match.rule === "3+3" || match.rule === "prefix-only-5")) {
      flagged.push({
        name, address,
        resembles: match.trusted.name ?? match.trusted.address,
        rule: `first ${match.prefixLen} and last ${match.suffixLen} characters match`,
      });
    }
    contacts.push({ address, name, lastPaidAt: typeof row?.lastPaidAt === "string" ? row.lastPaidAt : undefined });
  }
  return { contacts, imported: contacts.length, skipped, flagged };
}
