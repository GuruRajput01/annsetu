import { divRoundHalfUp } from "../money";

/**
 * Item-wise GST calculation.
 *
 * Nothing here knows any specific GST rate. Each line arrives with the rate the restaurant
 * configured for that item (or the restaurant's default rate), and this code just does the maths.
 *
 * Rules implemented:
 *  - Tax is calculated per line (item-wise), then summed.
 *  - Prices can be tax-inclusive (menu price is what the guest pays) or tax-exclusive (tax added on top).
 *  - Intra-state supply (all dine-in): tax splits into CGST + SGST. Odd paise goes to SGST.
 *  - Inter-state supply (e.g. B2B invoice to another state): all tax is IGST.
 *  - Composition-scheme and unregistered restaurants collect NO tax (a "Bill of Supply").
 *  - Optional round-off of the grand total to the nearest rupee, shown as a separate line.
 */

export type TaxScheme = "regular" | "composition" | "unregistered";
export type SupplyType = "intra" | "inter";

export interface LineInput {
  name: string;
  hsnSacCode?: string | null;
  unitPaise: number; // listed price of one unit, as shown on the menu
  qty: number;
  ratePercent: number; // total GST rate for this line, e.g. 5 or 12.5. Max 2 decimals.
}

export interface TaxContext {
  scheme: TaxScheme;
  pricesIncludeTax: boolean;
  supply: SupplyType;
  roundTotalToRupee: boolean;
}

export interface TaxedLine {
  name: string;
  hsnSacCode: string | null;
  qty: number;
  unitPaise: number;
  ratePercent: number; // the rate actually applied (0 for composition/unregistered)
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  lineTotalPaise: number; // taxable + tax
}

export interface RateRow {
  ratePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
}

export interface OrderTax {
  lines: TaxedLine[];
  byRate: RateRow[];
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  roundOffPaise: number;
  totalPaise: number; // taxable + tax + roundOff: the amount the guest pays
}

const MAX_QTY = 100;

function rateToBasisPoints(ratePercent: number): number {
  if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    throw new RangeError(`GST rate must be between 0 and 100 (got ${ratePercent})`);
  }
  const bp = Math.round(ratePercent * 100);
  if (Math.abs(bp - ratePercent * 100) > 1e-6) throw new RangeError(`GST rate allows at most 2 decimals (got ${ratePercent})`);
  return bp;
}

function assertLine(l: LineInput) {
  if (!Number.isInteger(l.unitPaise) || l.unitPaise < 0) throw new RangeError(`"${l.name}": price must be a non-negative whole number of paise`);
  if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) throw new RangeError(`"${l.name}": quantity must be a whole number from 1 to ${MAX_QTY}`);
}

export function calculateOrderTax(input: LineInput[], ctx: TaxContext): OrderTax {
  if (input.length === 0) throw new RangeError("order has no items");
  const collectsTax = ctx.scheme === "regular";

  const lines: TaxedLine[] = input.map((l) => {
    assertLine(l);
    const bp = collectsTax ? rateToBasisPoints(l.ratePercent) : 0;
    const gross = l.unitPaise * l.qty;

    let taxable: number;
    let tax: number;
    if (ctx.pricesIncludeTax) {
      taxable = divRoundHalfUp(gross * 10000, 10000 + bp); // back out the tax from the listed price
      tax = gross - taxable;
    } else {
      taxable = gross;
      tax = divRoundHalfUp(gross * bp, 10000);
    }

    const intra = ctx.supply === "intra";
    const cgst = intra ? Math.floor(tax / 2) : 0;
    const sgst = intra ? tax - cgst : 0;
    const igst = intra ? 0 : tax;

    return {
      name: l.name,
      hsnSacCode: l.hsnSacCode ?? null,
      qty: l.qty,
      unitPaise: l.unitPaise,
      ratePercent: bp / 100,
      taxablePaise: taxable,
      cgstPaise: cgst,
      sgstPaise: sgst,
      igstPaise: igst,
      taxPaise: tax,
      lineTotalPaise: taxable + tax,
    };
  });

  const sum = (f: (l: TaxedLine) => number) => lines.reduce((a, l) => a + f(l), 0);
  const taxablePaise = sum((l) => l.taxablePaise);
  const cgstPaise = sum((l) => l.cgstPaise);
  const sgstPaise = sum((l) => l.sgstPaise);
  const igstPaise = sum((l) => l.igstPaise);
  const taxPaise = cgstPaise + sgstPaise + igstPaise;
  const beforeRound = taxablePaise + taxPaise;
  const roundOffPaise = ctx.roundTotalToRupee ? divRoundHalfUp(beforeRound, 100) * 100 - beforeRound : 0;

  const groups = new Map<number, RateRow>();
  for (const l of lines) {
    const g = groups.get(l.ratePercent) ?? { ratePercent: l.ratePercent, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, taxPaise: 0 };
    g.taxablePaise += l.taxablePaise;
    g.cgstPaise += l.cgstPaise;
    g.sgstPaise += l.sgstPaise;
    g.igstPaise += l.igstPaise;
    g.taxPaise += l.taxPaise;
    groups.set(l.ratePercent, g);
  }

  return {
    lines,
    byRate: [...groups.values()].sort((a, b) => a.ratePercent - b.ratePercent),
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    taxPaise,
    roundOffPaise,
    totalPaise: beforeRound + roundOffPaise,
  };
}
