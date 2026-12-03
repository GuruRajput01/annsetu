export interface InvoiceLine {
  name: string;
  hsn: string | null;
  qty: number;
  unitPaise: number;
  ratePercent: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

/** Mirrors a row of the `invoices` table. The invoice is a frozen snapshot, so later menu or tax edits never change it. */
export interface InvoiceData {
  invoiceNo: string;
  kind: "tax_invoice" | "bill_of_supply";
  issuedAt: Date;
  timezone: string;
  seller: {
    legalName: string;
    tradeName?: string | null;
    gstin?: string | null;
    address: string;
    stateCode?: string | null;
    stateName?: string | null;
    fssai?: string | null;
  };
  buyer?: { name?: string | null; gstin?: string | null; stateCode?: string | null } | null;
  supply: "intra" | "inter";
  pricesIncludeTax: boolean;
  tableLabel?: string | null;
  orderNo?: number | null;
  lines: InvoiceLine[];
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  footer?: string | null;
}
