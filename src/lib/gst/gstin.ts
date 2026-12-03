/**
 * GSTIN validation. A GSTIN is 15 characters:
 *   2 digits state code + 10-char PAN + 1 entity number + 'Z' + 1 check character.
 * We check the format AND the check character (a mod-36 checksum), which catches most typing mistakes.
 */
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Computes the 15th character from the first 14. */
export function gstinCheckChar(first14: string): string {
  if (first14.length !== 14) throw new RangeError("need exactly 14 characters");
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(first14.charAt(i));
    if (v < 0) throw new RangeError(`invalid character "${first14.charAt(i)}"`);
    const prod = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return CHARS.charAt((36 - (sum % 36)) % 36);
}

export type GstinResult = { valid: true; stateCode: string; pan: string } | { valid: false; reason: string };

export function validateGstin(input: string): GstinResult {
  const g = input.trim().toUpperCase();
  if (g.length !== 15) return { valid: false, reason: "GSTIN must be 15 characters" };
  if (!GSTIN_REGEX.test(g)) return { valid: false, reason: "GSTIN format is invalid" };
  if (gstinCheckChar(g.slice(0, 14)) !== g.charAt(14)) return { valid: false, reason: "GSTIN check character is wrong" };
  return { valid: true, stateCode: g.slice(0, 2), pan: g.slice(2, 12) };
}
