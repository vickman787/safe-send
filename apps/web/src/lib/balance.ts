/**
 * Balance display helpers for the Check page.
 * Balances are public chain data read through the browser RPC connection;
 * no server key is involved.
 */

/** Format a token amount for display: grouped, up to 6 decimal places, no trailing zeros. */
export function formatTokenAmount(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  if (amount !== 0 && Math.abs(amount) < 0.000001) return amount.toExponential(2);
  return amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 6 });
}

/**
 * True when the entered amount is more than the known balance.
 * Unknown balance (null, still loading or RPC error) never blocks: the
 * simulation and the wallet remain the final guard in that case.
 */
export function isInsufficient(amount: number, balance: number | null): boolean {
  if (balance === null || !Number.isFinite(amount) || amount <= 0) return false;
  return amount > balance;
}

/** Balance of one mint from token-account rows, aggregated; 0 when no account exists. */
export function balanceOfMint(rows: { mint: string; amount: number }[], mint: string): number {
  return rows.filter((r) => r.mint === mint).reduce((sum, r) => sum + (r.amount || 0), 0);
}
