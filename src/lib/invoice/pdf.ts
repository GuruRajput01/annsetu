import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatPaise } from "../money";
import { amountInWords } from "./words";
import type { InvoiceData } from "./types";

/**
 * Generates an A4 GST invoice (or Bill of Supply) PDF. Pure function: data in, bytes out.
 * Uses the built-in Helvetica font, which cannot draw the rupee sign or Indian scripts, so amounts
 * use "Rs." and unsupported characters print as "?". Embedding a Unicode font is a later enhancement.
 */

const A4 = { w: 595.28, h: 841.89 };
const M = 36;
const INK = rgb(0.13, 0.19, 0.16);
const MUTED = rgb(0.36, 0.42, 0.39);
const GREEN = rgb(0.12, 0.3, 0.23);
const RULE = rgb(0.8, 0.84, 0.8);

/** Helvetica (WinAnsi) can't encode everything. Replace what it can't draw. */
function safe(s: string): string {
  return s
    .replace(/[\u00A0\u2000-\u200B\u202F]/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, "?");
}

class Writer {
  page!: PDFPage;
  y = 0;
  constructor(private doc: PDFDocument, readonly font: PDFFont, readonly bold: PDFFont) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([A4.w, A4.h]);
    this.y = A4.h - M;
  }
  ensure(h: number) {
    if (this.y - h < M + 30) this.newPage();
  }
  text(s: string, x: number, size = 9, opts: { bold?: boolean; color?: ReturnType<typeof rgb>; right?: number; maxWidth?: number } = {}) {
    const f = opts.bold ? this.bold : this.font;
    let t = safe(s);
    if (opts.maxWidth) while (t.length > 1 && f.widthOfTextAtSize(t, size) > opts.maxWidth) t = t.slice(0, -1);
    const px = opts.right !== undefined ? opts.right - f.widthOfTextAtSize(t, size) : x;
    this.page.drawText(t, { x: px, y: this.y, size, font: f, color: opts.color ?? INK });
  }
  rule(color = RULE) {
    this.page.drawLine({ start: { x: M, y: this.y }, end: { x: A4.w - M, y: this.y }, thickness: 0.6, color });
  }
}

export async function generateInvoicePdf(inv: InvoiceData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const title = inv.kind === "tax_invoice" ? "TAX INVOICE" : "BILL OF SUPPLY";
  doc.setTitle(`${title} ${inv.invoiceNo}`);
  doc.setProducer("TableTap");
  const w = new Writer(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const R = A4.w - M;

  // --- Seller header ---
  w.text(inv.seller.tradeName || inv.seller.legalName, M, 16, { bold: true, color: GREEN });
  w.text(title, 0, 12, { bold: true, right: R });
  w.y -= 14;
  if (inv.seller.tradeName && inv.seller.tradeName !== inv.seller.legalName) {
    w.text(inv.seller.legalName, M, 9, { color: MUTED });
    w.y -= 12;
  }
  for (const part of inv.seller.address.split(/\n|, (?=.{40,})/).filter(Boolean)) {
    w.text(part.trim(), M, 9, { color: MUTED, maxWidth: 330 });
    w.y -= 11;
  }
  if (inv.seller.gstin) {
    const st = inv.seller.stateName ? ` (State: ${inv.seller.stateName}, ${inv.seller.stateCode})` : "";
    w.text(`GSTIN: ${inv.seller.gstin}${st}`, M, 9, { bold: true });
    w.y -= 11;
  }
  if (inv.seller.fssai) {
    w.text(`FSSAI Lic. No: ${inv.seller.fssai}`, M, 9);
    w.y -= 11;
  }
  w.y -= 4;
  w.rule();
  w.y -= 14;

  // --- Invoice meta ---
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: inv.timezone }).format(inv.issuedAt);
  w.text(`Invoice No: ${inv.invoiceNo}`, M, 10, { bold: true });
  w.text(`Date: ${when}`, 0, 10, { right: R });
  w.y -= 13;
  const meta = [inv.tableLabel ? `Table: ${inv.tableLabel}` : "", inv.orderNo ? `Order #${inv.orderNo}` : ""].filter(Boolean).join("    ");
  if (meta) {
    w.text(meta, M, 9, { color: MUTED });
    w.y -= 13;
  }
  if (inv.buyer && (inv.buyer.name || inv.buyer.gstin)) {
    w.text(`Billed to: ${inv.buyer.name ?? ""}${inv.buyer.gstin ? "   GSTIN: " + inv.buyer.gstin : ""}`, M, 9);
    w.y -= 13;
  }
  w.y -= 4;

  // --- Items table ---
  // x of left-aligned columns, and RIGHT edges of numeric columns (numbers are right-aligned to these)
  const cols = { n: M, name: M + 20, hsn: M + 185, qtyR: M + 262, rateR: M + 322, taxableR: M + 386, gstR: M + 424, taxR: M + 474, amtR: R };
  const header = () => {
    w.page.drawRectangle({ x: M, y: w.y - 4, width: R - M, height: 16, color: rgb(0.93, 0.95, 0.9) });
    w.text("#", cols.n + 2, 8, { bold: true });
    w.text("Item", cols.name, 8, { bold: true });
    w.text("HSN/SAC", cols.hsn, 8, { bold: true });
    w.text("Qty", 0, 8, { bold: true, right: cols.qtyR });
    w.text("Rate", 0, 8, { bold: true, right: cols.rateR });
    w.text("Taxable", 0, 8, { bold: true, right: cols.taxableR });
    w.text("GST%", 0, 8, { bold: true, right: cols.gstR });
    w.text("Tax", 0, 8, { bold: true, right: cols.taxR });
    w.text("Amount", 0, 8, { bold: true, right: cols.amtR });
    w.y -= 18;
  };
  header();
  inv.lines.forEach((l, i) => {
    if (w.y - 14 < M + 30) {
      w.newPage();
      header();
    }
    const tax = l.cgstPaise + l.sgstPaise + l.igstPaise;
    w.text(String(i + 1), cols.n + 2, 8.5);
    w.text(l.name, cols.name, 8.5, { maxWidth: 165 });
    w.text(l.hsn ?? "-", cols.hsn, 8.5);
    w.text(String(l.qty), 0, 8.5, { right: cols.qtyR });
    w.text(formatPaise(l.unitPaise), 0, 8.5, { right: cols.rateR });
    w.text(formatPaise(l.taxablePaise), 0, 8.5, { right: cols.taxableR });
    w.text(l.ratePercent.toString(), 0, 8.5, { right: cols.gstR });
    w.text(formatPaise(tax), 0, 8.5, { right: cols.taxR });
    w.text(formatPaise(l.taxablePaise + tax), 0, 8.5, { right: cols.amtR });
    w.y -= 13;
  });
  w.rule();
  w.y -= 14;
  if (inv.pricesIncludeTax && inv.kind === "tax_invoice") {
    w.text("Listed prices are inclusive of GST. Taxable value and tax are shown separately above.", M, 8, { color: MUTED });
    w.y -= 14;
  }

  // --- Totals ---
  w.ensure(130);
  const totalRow = (label: string, paise: number, bold = false) => {
    w.text(label, 0, bold ? 11 : 9.5, { bold, right: R - 110 });
    w.text(formatPaise(paise), 0, bold ? 11 : 9.5, { bold, right: R });
    w.y -= bold ? 16 : 13;
  };
  totalRow("Taxable value", inv.taxablePaise);
  if (inv.kind === "tax_invoice") {
    if (inv.supply === "intra") {
      totalRow("CGST", inv.cgstPaise);
      totalRow("SGST", inv.sgstPaise);
    } else {
      totalRow("IGST", inv.igstPaise);
    }
  }
  if (inv.roundOffPaise !== 0) totalRow("Round off", inv.roundOffPaise);
  w.rule(GREEN);
  w.y -= 14;
  totalRow("Total (Rs.)", inv.totalPaise, true);
  w.text(amountInWords(inv.totalPaise), M, 9, { color: MUTED, maxWidth: R - M });
  w.y -= 20;

  // --- Tax summary by rate (only when tax is collected) ---
  if (inv.kind === "tax_invoice" && inv.taxPaise > 0) {
    w.ensure(30 + 14 * 6);
    w.text("Tax summary", M, 9, { bold: true });
    w.y -= 13;
    const byRate = new Map<number, { taxable: number; cgst: number; sgst: number; igst: number }>();
    for (const l of inv.lines) {
      const g = byRate.get(l.ratePercent) ?? { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      g.taxable += l.taxablePaise; g.cgst += l.cgstPaise; g.sgst += l.sgstPaise; g.igst += l.igstPaise;
      byRate.set(l.ratePercent, g);
    }
    const sx = { rate: M + 40, taxable: M + 130, cgst: M + 200, sgst: M + 270, igst: M + 340, tot: M + 420 };
    w.text("GST%", M, 8, { bold: true });
    w.text("Taxable", 0, 8, { bold: true, right: sx.taxable });
    w.text("CGST", 0, 8, { bold: true, right: sx.cgst });
    w.text("SGST", 0, 8, { bold: true, right: sx.sgst });
    w.text("IGST", 0, 8, { bold: true, right: sx.igst });
    w.text("Total tax", 0, 8, { bold: true, right: sx.tot });
    w.y -= 12;
    for (const [rate, g] of [...byRate].sort((a, b) => a[0] - b[0])) {
      w.ensure(14);
      w.text(rate.toString(), M, 8.5);
      w.text(formatPaise(g.taxable), 0, 8.5, { right: sx.taxable });
      w.text(formatPaise(g.cgst), 0, 8.5, { right: sx.cgst });
      w.text(formatPaise(g.sgst), 0, 8.5, { right: sx.sgst });
      w.text(formatPaise(g.igst), 0, 8.5, { right: sx.igst });
      w.text(formatPaise(g.cgst + g.sgst + g.igst), 0, 8.5, { right: sx.tot });
      w.y -= 12;
    }
    w.y -= 8;
  }

  if (inv.footer) {
    w.ensure(30);
    w.text(inv.footer, M, 8.5, { color: MUTED, maxWidth: R - M });
    w.y -= 12;
  }
  if (inv.kind === "bill_of_supply") {
    w.text("Bill of Supply. No GST is charged on this bill.", M, 8.5, { color: MUTED });
  }

  // page numbers
  const pages = doc.getPages();
  pages.forEach((p, i) =>
    p.drawText(`Page ${i + 1} of ${pages.length}`, { x: R - 50, y: 20, size: 8, font: w.font, color: MUTED }),
  );

  return doc.save();
}
