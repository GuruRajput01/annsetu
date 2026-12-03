import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateInvoicePdf } from "./pdf";
import { calculateOrderTax } from "../gst/calc";
import type { InvoiceData } from "./types";

function build(kind: "tax_invoice" | "bill_of_supply", itemCount = 3): InvoiceData {
  const t = calculateOrderTax(
    Array.from({ length: itemCount }, (_, i) => ({ name: `Dish number ${i + 1}`, unitPaise: 18000 + i * 100, qty: 1 + (i % 3), ratePercent: i % 2 ? 18 : 5, hsnSacCode: "996331" })),
    { scheme: kind === "tax_invoice" ? "regular" : "unregistered", pricesIncludeTax: true, supply: "intra", roundTotalToRupee: true },
  );
  return {
    invoiceNo: "INV/2627/000042", kind, issuedAt: new Date("2026-12-01T13:05:00Z"), timezone: "Asia/Kolkata",
    seller: { legalName: "Demo Hospitality Pvt Ltd", tradeName: "Demo Bistro", gstin: "09ABCDE1234F1ZY", address: "12 Market Road, Ghaziabad, Uttar Pradesh 201001", stateCode: "09", stateName: "Uttar Pradesh", fssai: "12345678901234" },
    supply: "intra", pricesIncludeTax: true, tableLabel: "T4", orderNo: 17,
    lines: t.lines.map((l) => ({ name: l.name, hsn: l.hsnSacCode, qty: l.qty, unitPaise: l.unitPaise, ratePercent: l.ratePercent, taxablePaise: l.taxablePaise, cgstPaise: l.cgstPaise, sgstPaise: l.sgstPaise, igstPaise: l.igstPaise })),
    taxablePaise: t.taxablePaise, cgstPaise: t.cgstPaise, sgstPaise: t.sgstPaise, igstPaise: t.igstPaise, taxPaise: t.taxPaise, roundOffPaise: t.roundOffPaise, totalPaise: t.totalPaise,
    footer: "Thank you for dining with us.",
  };
}

describe("generateInvoicePdf", () => {
  it("produces a valid one-page PDF for a tax invoice", async () => {
    const bytes = await generateInvoicePdf(build("tax_invoice"));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("TAX INVOICE INV/2627/000042");
  });
  it("produces a Bill of Supply for unregistered restaurants", async () => {
    const doc = await PDFDocument.load(await generateInvoicePdf(build("bill_of_supply")));
    expect(doc.getTitle()).toBe("BILL OF SUPPLY INV/2627/000042");
  });
  it("paginates long orders and survives characters Helvetica cannot draw", async () => {
    const data = build("tax_invoice", 80);
    data.lines[0]!.name = "पनीर टिक्का ₹ special";
    const doc = await PDFDocument.load(await generateInvoicePdf(data));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
});
