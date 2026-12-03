import { describe, it, expect } from "vitest";
import { gstinCheckChar, validateGstin } from "./gstin";

describe("validateGstin", () => {
  it("accepts a publicly cited sample GSTIN (independent checksum check)", () => {
    expect(validateGstin("27AAPFU0939F1ZV")).toEqual({ valid: true, stateCode: "27", pan: "AAPFU0939F" });
  });
  it("accepts the fake demo GSTIN used in seed data", () => {
    expect(validateGstin("09ABCDE1234F1ZY").valid).toBe(true);
  });
  it("is case and whitespace tolerant", () => {
    expect(validateGstin("  09abcde1234f1zy ").valid).toBe(true);
  });
  it("rejects a wrong check character", () => {
    const r = validateGstin("09ABCDE1234F1ZX");
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toMatch(/check character/);
  });
  it("rejects wrong length and bad format", () => {
    expect(validateGstin("09ABCDE1234F1Z").valid).toBe(false);
    expect(validateGstin("ABABCDE1234F1ZY").valid).toBe(false); // state code must be digits
    expect(validateGstin("09ABCDE1234F1AY").valid).toBe(false); // 14th char must be Z
  });
  it("computes the check character", () => {
    expect(gstinCheckChar("09ABCDE1234F1Z")).toBe("Y");
  });
});
