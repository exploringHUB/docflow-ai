import type { Audit, Extraction, LedgerRow } from "./types";

/** Suggested codes follow Xero's default chart of accounts. Every org should map its own. */
const ACCOUNTS: [RegExp, string, string][] = [
  [/packag|carton|mailer|corrugat|raw material|inventory|stock/i, "310", "Cost of Goods Sold"],
  [/repair|maintenance|electric|plumb|switchboard|hvac/i, "473", "Repairs and Maintenance"],
  [/software|subscription|licen[cs]e|saas|hosting|cloud/i, "485", "Subscriptions"],
  [/consult|legal|accounting|advisory|design|develop/i, "412", "Consulting & Accounting"],
  [/advert|marketing|campaign|print/i, "400", "Advertising"],
  [/flight|hotel|taxi|travel|train|uber/i, "493", "Travel"],
  [/office|paper|toner|chair|desk|stationery|monitor/i, "453", "Office Expenses"],
  [/freight|courier|shipping|postage|fuel surcharge|logistics/i, "425", "Freight & Courier"],
];

export function suggestAccount(x: Extraction) {
  // Weigh each category by the money spent on it, so a freight line doesn't decide.
  const spend = new Map<number, number>();
  for (const l of x.lineItems) {
    const i = ACCOUNTS.findIndex(([re]) => re.test(l.description));
    if (i >= 0) spend.set(i, (spend.get(i) ?? 0) + l.amount);
  }
  const top = [...spend].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ACCOUNTS.findIndex(([re]) => re.test(x.vendorName ?? ""));
  const hit = ACCOUNTS[top];
  return hit ? { code: hit[1], name: hit[2] } : { code: "429", name: "General Expenses" };
}

export function buildLedgerRow(x: Extraction, audit: Audit): LedgerRow {
  const account = suggestAccount(x);
  return {
    date: x.issueDate,
    contact: x.vendorName ?? "Unknown vendor",
    reference: x.invoiceNumber ?? "",
    accountCode: account.code,
    accountName: account.name,
    net: x.subtotal,
    tax: x.tax,
    total: x.total,
    currency: x.currency,
    status: audit.verdict === "approved" ? "Ready to pay" : audit.verdict === "review" ? "Needs approval" : "On hold",
  };
}

export type LedgerFormat = "xero" | "quickbooks";

type Cell = string | number | null;
function cell(v: Cell) {
  if (v === null) return "";
  if (typeof v === "number") return String(v);
  // Stop a pasted "=HYPERLINK(...)" from running when the file is opened in Excel.
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function regionalDate(iso: string | null, currency: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return currency === "USD" ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
}

const taxTypeFor = (x: Extraction) => {
  if (!x.tax) return "Tax Exempt";
  if (x.currency === "AUD" || x.currency === "NZD") return "GST on Expenses";
  if (x.currency === "GBP") return "20% (VAT on Expenses)";
  return "Tax on Purchases";
};

/**
 * One CSV line per invoice line, each with its own amount before tax. Tax is spread so the lines sum
 * exactly to the invoice tax. "Total" keeps the column name from Xero's bill template.
 */
export function buildCsv(x: Extraction, row: LedgerRow, format: LedgerFormat): string {
  const items = x.lineItems.length
    ? x.lineItems
    : [{ description: "Invoice total", quantity: 1, unitPrice: x.subtotal ?? x.total ?? 0, amount: x.subtotal ?? x.total ?? 0 }];
  const base = items.reduce((a, l) => a + l.amount, 0);
  const taxCents = Math.round((x.tax ?? 0) * 100);
  let used = 0;
  const taxes = items.map((l, i) => {
    const c = i === items.length - 1 ? taxCents - used : Math.round(base ? (taxCents * l.amount) / base : 0);
    used += c;
    return c / 100;
  });
  const issue = regionalDate(x.issueDate, x.currency);
  const due = regionalDate(x.dueDate, x.currency);

  const rows: Cell[][] =
    format === "xero"
      ? [
          ["*ContactName", "*InvoiceNumber", "*InvoiceDate", "*DueDate", "Total", "Description", "*Quantity", "*UnitAmount", "*AccountCode", "*TaxType", "TaxAmount", "Currency"],
          ...items.map((l, i): Cell[] => [row.contact, row.reference, issue, due, l.amount, l.description, l.quantity, l.unitPrice, row.accountCode, taxTypeFor(x), taxes[i], x.currency]),
        ]
      : [
          ["Bill No", "Vendor", "Bill Date", "Due Date", "Memo", "Account", "Line Description", "Line Amount", "Line Tax Amount", "Currency"],
          ...items.map((l, i): Cell[] => [row.reference, row.contact, issue, due, x.poNumber ? `PO ${x.poNumber.replace(/^PO[- ]?/i, "")}` : "", row.accountName, l.description, l.amount, taxes[i], x.currency]),
        ];
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function csvFilename(row: LedgerRow, format: LedgerFormat) {
  const ref = (row.reference || "bill").replace(/[^\w-]+/g, "-");
  return `${format}-${ref}${row.status === "On hold" ? "-HOLD" : ""}.csv`;
}
