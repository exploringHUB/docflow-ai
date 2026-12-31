import { describe, expect, it } from "vitest";
import { auditInvoice } from "@/lib/audit";
import { buildDraft } from "@/lib/draft";
import { buildCsv, buildLedgerRow } from "@/lib/export";
import { parseAmount, parseInvoice } from "@/lib/parser";
import { buildReport } from "@/lib/pdf";
import { moneyCaught, plainFindings } from "@/lib/plain";
import { DEFAULT_RULES, SAMPLES } from "@/lib/samples";
import type { Extraction } from "@/lib/types";

const textOf = (id: string) => SAMPLES.find((s) => s.id === id)!.text;
const sample = (id: string) => parseInvoice(textOf(id));
const run = (text: string, rules = DEFAULT_RULES) => {
  const x = parseInvoice(text);
  return { x, audit: auditInvoice(x, rules) };
};
const check = (a: ReturnType<typeof auditInvoice>, id: string) => a.checks.find((c) => c.id === id)!;

describe("sample scenarios", () => {
  it("reads and flags the 14% price hike", () => {
    const x = sample("price-hike");
    expect(x).toMatchObject({
      vendorName: "Harbor & Pine Packaging Co.", invoiceNumber: "HP-10482", poNumber: "4500871",
      issueDate: "2026-12-14", dueDate: "2027-01-13", currency: "USD", subtotal: 2345, tax: 193.46, total: 2538.46,
    });
    expect(x.lineItems).toEqual([
      { description: "Corrugated mailer box 12x9", quantity: 2400, unitPrice: 0.57, amount: 1368 },
      { description: 'Kraft paper roll 24"', quantity: 12, unitPrice: 38, amount: 456 },
      { description: "Packing tape, case of 36", quantity: 8, unitPrice: 54.5, amount: 436 },
      { description: "Freight, Tacoma to Reno", quantity: 1, unitPrice: 85, amount: 85 },
    ]);
    const a = auditInvoice(x, DEFAULT_RULES);
    expect(a.verdict).toBe("anomaly");
    expect(check(a, "price").title).toBe("Unit price 14% higher than usual");
    expect(check(a, "price").detail).toContain("$168.00 over");
    expect(check(a, "limit").title).toBe("Over the $2,500 limit");
    expect(buildDraft(x, a, DEFAULT_RULES)).toMatchObject({ kind: "vendor_email" });
  });

  it("reads and flags the duplicate bill", () => {
    const x = sample("duplicate");
    expect(x).toMatchObject({
      vendorName: "Apex Logistics", invoiceNumber: "INV-4092", poNumber: "PO-3318",
      issueDate: "2026-12-01", dueDate: "2026-12-31", currency: "USD", subtotal: 2250, tax: 200, total: 2450,
    });
    expect(x.lineItems).toEqual([
      { description: "Pallet freight, Dallas hub", quantity: 5, unitPrice: 400, amount: 2000 },
      { description: "Fuel surcharge", quantity: 1, unitPrice: 250, amount: 250 },
    ]);
    const a = auditInvoice(x, DEFAULT_RULES);
    expect(a.checks.filter((c) => c.status !== "pass").map((c) => c.id)).toEqual(["duplicate"]);
    expect(a.verdict).toBe("anomaly");
  });

  it("passes the clean invoice on every check", () => {
    const x = sample("clean");
    expect(x).toMatchObject({
      vendorName: "Nordhaven Office Supply GmbH", invoiceNumber: "NH-2026-0918", poNumber: "PO-7742",
      issueDate: "2026-12-10", dueDate: "2027-01-09", currency: "EUR", subtotal: 1815, tax: 344.85, total: 2159.85,
    });
    expect(x.lineItems).toHaveLength(5);
    const a = auditInvoice(x, DEFAULT_RULES);
    expect(a.verdict).toBe("approved");
    expect(a.checks.every((c) => c.status === "pass")).toBe(true);
    expect(a.headline).toBe("All checks passed — ready for payment");
  });
});

describe("pasted documents", () => {
  it("reads a card receipt", () => {
    const { x } = run(`Blue Door Cafe\n12 High St\nReceipt #8841\n03/04/2026 12:41\n2x Flat white  4.50  9.00\nBanana bread  5.25\nSubtotal 14.25\nTax 1.25\nTotal $15.50\nVISA ****4242`);
    expect(x).toMatchObject({ vendorName: "Blue Door Cafe", invoiceNumber: "8841", issueDate: "2026-03-04", subtotal: 14.25, tax: 1.25, total: 15.5, currency: "USD" });
    expect(x.lineItems).toEqual([
      { description: "Flat white", quantity: 2, unitPrice: 4.5, amount: 9 },
      { description: "Banana bread", quantity: 1, unitPrice: 5.25, amount: 5.25 },
    ]);
  });

  it("reads European number formats", () => {
    const { x } = run(`Muster GmbH\nRechnungsnummer: RE-5521\nRechnungsdatum: 14.12.2026\nBeratung 10 125,50 1.255,00\nZwischensumme 1.255,00 €\nMwSt 19% 238,45 €\nGesamtbetrag 1.493,45 €`);
    expect(x).toMatchObject({ vendorName: "Muster GmbH", invoiceNumber: "RE-5521", issueDate: "2026-12-14", subtotal: 1255, tax: 238.45, total: 1493.45, currency: "EUR" });
    expect(x.lineItems[0]).toMatchObject({ quantity: 10, unitPrice: 125.5, amount: 1255 });
  });

  it("reads a UK email with pounds, terms and pipe columns", () => {
    const { x } = run(`From: Oakline Studio Ltd <hello@oakline.example>\nInvoice OS-118 dated 1 March 2026, net 14\n| Brand workshop | 2 | £450.00 | £900.00 |\n| Travel | 1 | £62.40 | £62.40 |\nSubtotal £962.40\nVAT (20%) £192.48\nTotal £1,154.88`);
    expect(x).toMatchObject({ vendorName: "Oakline Studio Ltd", invoiceNumber: "OS-118", issueDate: "2026-03-01", dueDate: "2026-03-15", currency: "GBP", total: 1154.88, tax: 192.48 });
    expect(x.lineItems.map((l) => l.description)).toEqual(["Brand workshop", "Travel"]);
  });

  it("flags a line and a total that don't add up, a missing PO, and similar amounts", () => {
    const line = run(`Acme LLC\nInvoice #77\nDate: 01/05/2026\nDue: 02/05/2026\nWidget  10  5.00  55.00\nSubtotal 55.00\nTax 0.00\nTotal $55.00`);
    expect(check(line.audit, "math")).toMatchObject({ status: "fail", lines: [0] });
    expect(check(line.audit, "po").status).toBe("warn");
    const total = run(`Acme LLC\nInvoice #78\nWidget  10  5.00  50.00\nSubtotal 50.00\nTax 5.00\nTotal $65.00`);
    expect(check(total.audit, "math").title).toBe("Invoice total doesn't add up");
    const amount = run(textOf("duplicate").replaceAll("4092", "4099"));
    expect(check(amount.audit, "duplicate").status).toBe("warn");
  });

  it("does not compare prices across currencies and honours rule changes", () => {
    const eur = run(textOf("price-hike").replace("USD     $", "EUR     "));
    expect(check(eur.audit, "price").status).toBe("skipped");
    const relaxed = run(textOf("price-hike"), { ...DEFAULT_RULES, autoApproveLimit: 5000, priceTolerancePct: 15 });
    expect(relaxed.audit.verdict).toBe("approved");
  });

  it("returns nothing for text that isn't an invoice", () => {
    const { x } = run("hello, are we still on for lunch tomorrow at noon?");
    expect(x.total).toBeNull();
    expect(x.lineItems).toEqual([]);
  });

  it("parses amounts", () => {
    expect(parseAmount("1,234.56")).toBe(1234.56);
    expect(parseAmount("1.234,56", true)).toBe(1234.56);
    expect(parseAmount("2,400")).toBe(2400);
    expect(parseAmount("0.0575")).toBe(0.0575);
  });
});

describe("plain-English findings", () => {
  const findings = (id: string) => {
    const x = sample(id);
    return { list: plainFindings(x, auditInvoice(x, DEFAULT_RULES), DEFAULT_RULES), caught: moneyCaught(x, DEFAULT_RULES) };
  };
  it("words each sample simply and totals the money caught", () => {
    const dup = findings("duplicate");
    expect(dup.list[0]).toMatchObject({ tone: "bad", title: "Duplicate Bill Found", detail: "Already paid Dec 14 ($2,450)" });
    expect(dup.caught).toBe(2450);
    const price = findings("price-hike");
    expect(price.list[0]).toMatchObject({ tone: "bad", title: "Price Jumped 14%" });
    expect(price.caught).toBe(168);
    const clean = findings("clean");
    expect(clean.list.every((f) => f.tone === "good")).toBe(true);
    expect(clean.caught).toBe(0);
  });
});

describe("CSV export", () => {
  it("keeps tax exact across lines and escapes cells", () => {
    const x = sample("price-hike");
    const rows = buildCsv(x, buildLedgerRow(x, auditInvoice(x, DEFAULT_RULES)), "xero").trim().split("\r\n");
    expect(rows).toHaveLength(5);
    expect(rows[2]).toContain('"Kraft paper roll 24"""');
    const tax = rows.slice(1).map((r) => Number(r.split(",").at(-2)));
    expect(tax.reduce((a, b) => a + b, 0)).toBeCloseTo(193.46, 5);
  });

  it("gives every line its own amount, adding up to the subtotal", () => {
    for (const s of SAMPLES) {
      const x = parseInvoice(s.text);
      const noCommas = { ...x, lineItems: x.lineItems.map((l) => ({ ...l, description: "Item" })) };
      const rows = buildCsv(noCommas, buildLedgerRow(x, auditInvoice(x, DEFAULT_RULES)), "xero").trim().split("\r\n").slice(1);
      const amounts = rows.map((r) => Number(r.split(",")[4]));
      expect(amounts).toEqual(x.lineItems.map((l) => l.amount));
      expect(amounts.reduce((a, b) => a + b, 0)).toBeCloseTo(x.subtotal!, 5);
    }
  });

  it("neutralises spreadsheet formulas", () => {
    const x = { ...sample("clean"), vendorName: "=HYPERLINK(1)" };
    const csv = buildCsv(x, buildLedgerRow(x, auditInvoice(x, DEFAULT_RULES)), "quickbooks");
    expect(csv).toContain("'=HYPERLINK(1)");
  });
});

describe("PDF report", () => {
  const report = (x: Extraction) => {
    const audit = auditInvoice(x, DEFAULT_RULES);
    return buildReport({ extraction: x, ledger: buildLedgerRow(x, audit), draft: buildDraft(x, audit, DEFAULT_RULES), findings: plainFindings(x, audit, DEFAULT_RULES), status: { tone: "warn", text: "Check" } });
  };
  it("stays on one page, even for very long invoices", async () => {
    const long = { ...sample("price-hike"), vendorName: "Very Long Vendor Name ".repeat(8), poNumber: null, dueDate: null };
    long.lineItems = Array.from({ length: 60 }, (_, i) => ({ ...long.lineItems[0], description: `${long.lineItems[0].description} ${i} ${"extra words ".repeat(12)}` }));
    for (const x of [...SAMPLES.map((s) => parseInvoice(s.text)), long, { ...sample("clean"), lineItems: [] }]) {
      expect((await report(x)).getNumberOfPages()).toBe(1);
    }
  });
});
