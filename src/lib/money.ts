/**
 * All money in this project is stored and calculated as integer paise (1 rupee = 100 paise).
 * Floating point is never used for money, so there are no 0.1 + 0.2 surprises.
 */

/** Integer division rounded half up. n >= 0, d > 0. */
export function divRoundHalfUp(n: number, d: number): number {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n < 0 || d <= 0) {
    throw new RangeError(`divRoundHalfUp needs non-negative integer n and positive integer d (got ${n}, ${d})`);
  }
  return Math.floor((2 * n + d) / (2 * d));
}

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 -> "1,234.56" (Indian digit grouping: 12,34,567.00). Handles negatives (round-off). */
export function formatPaise(paise: number): string {
  if (!Number.isInteger(paise)) throw new RangeError("paise must be an integer");
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  return sign + inr.format(Math.floor(abs / 100) + (abs % 100) / 100);
}

export function rupeesToPaise(rupees: number): number {
  const p = Math.round(rupees * 100);
  if (!Number.isFinite(p)) throw new RangeError("invalid amount");
  return p;
}
