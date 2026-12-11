const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** A Solana address: 32–44 base58 characters. */
export function isValidAddress(address: string): boolean {
  return typeof address === "string" && address.length >= 32 && address.length <= 44 && BASE58.test(address);
}

export function shortAddress(address: string): string {
  if (address.length <= 9) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function commonPrefixLen(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

export function commonSuffixLen(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

/**
 * Split `address` into the part shared with `other` at the start, the differing
 * middle, and the part shared at the end. Used to highlight "the middle is different".
 * Prefix/suffix are capped so a short address still shows a middle.
 */
export function highlightSegments(address: string, other: string): { prefix: string; middle: string; suffix: string } {
  const prefixLen = commonPrefixLen(address, other);
  const suffixLen = Math.min(commonSuffixLen(address, other), address.length - prefixLen);
  return {
    prefix: address.slice(0, prefixLen),
    middle: address.slice(prefixLen, address.length - suffixLen),
    suffix: address.slice(address.length - suffixLen),
  };
}

/** Fold a token name/symbol for comparison: NFKD, strip accents, lower-case, trim. */
export function foldName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
