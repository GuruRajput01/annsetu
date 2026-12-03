import { describe, it, expect } from "vitest";
import { calculateOrderTax, type LineInput, type TaxContext } from "./calc";

const regular: TaxContext = { scheme: "regular", pricesIncludeTax: false, supply: "intra", roundTotalToRupee: false };
const line = (o: Partial<LineInput> = {}): LineInput => ({ name: "Item", unitPaise: 20000, qty: 1, ratePercent: 5, ...o });

describe("calculateOrderTax: tax-exclusive prices", () => {
  it("adds tax on top and splits CGST/SGST equally", () => {
    const r = calculateOrderTax([line({ qty: 2 })], regular); // 2 x 200 = 400, 5% = 20
    expect(r.taxablePaise).toBe(40000);
    expect(r.cgstPaise).toBe(1000);
    expect(r.sgstPaise).toBe(1000);
    expect(r.igstPaise).toBe(0);
    expect(r.totalPaise).toBe(42000);
  });
  it("rounds half up on the paise", () => {
    const r = calculateOrderTax([line({ unitPaise: 9990 })], regular); // 5% of 99.90 = 4.995 -> 5.00
    expect(r.taxPaise).toBe(500);
  });
  it("gives the odd paisa to SGST", () => {
    const r = calculateOrderTax([line({ unitPaise: 10100 })], regular); // 5% of 101 = 5.05 -> 505 paise
    expect(r.taxPaise).toBe(505);
    expect(r.cgstPaise).toBe(252);
    expect(r.sgstPaise).toBe(253);
  });
});

describe("calculateOrderTax: tax-inclusive prices", () => {
  const inclusive: TaxContext = { ...regular, pricesIncludeTax: true };
  it("keeps the guest total equal to the listed price", () => {
    const r = calculateOrderTax([line({ unitPaise: 11800, ratePercent: 18 })], inclusive);
    expect(r.taxablePaise).toBe(10000);
    expect(r.taxPaise).toBe(1800);
    expect(r.totalPaise).toBe(11800);
  });
  it("works for any configured rate, not just standard slabs", () => {
    const r = calculateOrderTax([line({ unitPaise: 11250, ratePercent: 12.5 })], inclusive);
    expect(r.taxablePaise).toBe(10000);
    expect(r.taxPaise).toBe(1250);
    expect(r.totalPaise).toBe(11250);
  });
});

describe("calculateOrderTax: item-wise tax", () => {
  it("applies each item's own rate and groups by rate", () => {
    const r = calculateOrderTax(
      [
        line({ name: "Dal", unitPaise: 10000, ratePercent: 5 }),
        line({ name: "Water", unitPaise: 2000, qty: 2, ratePercent: 18 }),
        line({ name: "Naan", unitPaise: 4000, ratePercent: 5 }),
        line({ name: "Exempt item", unitPaise: 3000, ratePercent: 0 }),
      ],
      regular,
    );
    expect(r.lines.map((l) => l.taxPaise)).toEqual([500, 720, 200, 0]);
    expect(r.byRate.map((b) => b.ratePercent)).toEqual([0, 5, 18]);
    expect(r.byRate.find((b) => b.ratePercent === 5)).toMatchObject({ taxablePaise: 14000, taxPaise: 700 });
    expect(r.byRate.find((b) => b.ratePercent === 18)).toMatchObject({ taxablePaise: 4000, taxPaise: 720 });
  });
});

describe("calculateOrderTax: supply type and scheme", () => {
  it("uses IGST for inter-state supply", () => {
    const r = calculateOrderTax([line()], { ...regular, supply: "inter" });
    expect(r).toMatchObject({ cgstPaise: 0, sgstPaise: 0, igstPaise: 1000 });
  });
  it.each(["composition", "unregistered"] as const)("collects no tax for %s restaurants", (scheme) => {
    const r = calculateOrderTax([line({ qty: 3 })], { ...regular, scheme, pricesIncludeTax: true });
    expect(r.taxPaise).toBe(0);
    expect(r.totalPaise).toBe(60000);
    expect(r.lines[0]?.ratePercent).toBe(0);
  });
});

describe("calculateOrderTax: round-off", () => {
  it("rounds the grand total to the nearest rupee and shows the difference", () => {
    const r = calculateOrderTax([line({ unitPaise: 9990 })], { ...regular, roundTotalToRupee: true });
    expect(r.totalPaise).toBe(10500); // 99.90 + 5.00 = 104.90 -> 105.00
    expect(r.roundOffPaise).toBe(10);
  });
  it("can round down (negative round-off)", () => {
    const r = calculateOrderTax([line({ unitPaise: 10000 })], { ...regular, pricesIncludeTax: true, roundTotalToRupee: true });
    expect(r.totalPaise % 100).toBe(0);
    const r2 = calculateOrderTax([line({ unitPaise: 10030, ratePercent: 0 })], { ...regular, roundTotalToRupee: true });
    expect(r2.roundOffPaise).toBe(-30);
  });
});

describe("calculateOrderTax: validation", () => {
  it.each([
    ["negative price", { unitPaise: -1 }],
    ["fractional price", { unitPaise: 10.5 }],
    ["zero qty", { qty: 0 }],
    ["huge qty", { qty: 101 }],
    ["rate over 100", { ratePercent: 101 }],
    ["negative rate", { ratePercent: -1 }],
    ["3-decimal rate", { ratePercent: 5.123 }],
  ])("rejects %s", (_n, bad) => {
    expect(() => calculateOrderTax([line(bad)], regular)).toThrow(RangeError);
  });
  it("rejects an empty order", () => {
    expect(() => calculateOrderTax([], regular)).toThrow(/no items/);
  });
});

describe("calculateOrderTax: invariants hold for random orders", () => {
  function rng(seed: number) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  it("totals always reconcile (2000 random orders)", () => {
    const rand = rng(42);
    const rates = [0, 0.25, 3, 5, 12, 12.5, 18, 28, 40];
    for (let n = 0; n < 2000; n++) {
      const lines = Array.from({ length: 1 + Math.floor(rand() * 6) }, () =>
        line({ unitPaise: Math.floor(rand() * 200000), qty: 1 + Math.floor(rand() * 10), ratePercent: rates[Math.floor(rand() * rates.length)]! }),
      );
      const ctx: TaxContext = {
        scheme: "regular",
        pricesIncludeTax: rand() < 0.5,
        supply: rand() < 0.7 ? "intra" : "inter",
        roundTotalToRupee: rand() < 0.5,
      };
      const r = calculateOrderTax(lines, ctx);
      expect(r.taxPaise).toBe(r.cgstPaise + r.sgstPaise + r.igstPaise);
      expect(r.totalPaise).toBe(r.taxablePaise + r.taxPaise + r.roundOffPaise);
      expect(r.byRate.reduce((a, b) => a + b.taxPaise, 0)).toBe(r.taxPaise);
      for (const [i, l] of r.lines.entries()) {
        expect(l.lineTotalPaise).toBe(l.taxablePaise + l.taxPaise);
        expect(l.taxPaise).toBe(l.cgstPaise + l.sgstPaise + l.igstPaise);
        if (ctx.pricesIncludeTax) expect(l.lineTotalPaise).toBe(lines[i]!.unitPaise * lines[i]!.qty);
      }
      if (ctx.roundTotalToRupee) expect(r.totalPaise % 100).toBe(0);
    }
  });
});
