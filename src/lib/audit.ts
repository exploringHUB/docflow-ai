import { money, pct, plural, round2, shortDate } from "./format";
import type { Audit, AuditCheck, AuditRules, BillOnFile, Extraction, PriceBaseline } from "./types";

/**
 * The audit is plain code in both modes. The model reads the document; it does
 * not decide whether a bill gets paid, so the same invoice always gets the same answer.
 */

const STOP = new Set(["the", "of", "and", "for", "with", "per", "to", "co", "inc", "llc", "ltd", "limited", "pty", "gmbh", "corp", "company", "plc", "services"]);
const words = (s: string) =>
  new Set(
    s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").split(" ")
      .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w))
      .filter((w) => w && !STOP.has(w)),
  );
const overlap = (needle: Set<string>, hay: Set<string>) =>
  needle.size ? [...needle].filter((w) => hay.has(w)).length / needle.size : 0;

export function matchBaseline(description: string, currency: string | null, baselines: PriceBaseline[]) {
  const d = words(description);
  let best: PriceBaseline | null = null;
  let bestScore = 0;
  for (const b of baselines) {
    if (!b.item.trim() || b.unitPrice <= 0 || (currency && b.currency !== currency)) continue;
    const w = words(b.item);
    const score = overlap(w, d) + w.size / 100; // prefer the more specific of two full matches
    if (overlap(w, d) >= 0.66 && score > bestScore) [best, bestScore] = [b, score];
  }
  return best;
}

export interface PriceVariance {
  line: number;
  description: string;
  billed: number;
  expected: number;
  pct: number;
  overcharge: number;
}

export function priceVariances(x: Extraction, rules: AuditRules) {
  let compared = 0;
  const over: PriceVariance[] = [];
  x.lineItems.forEach((item, line) => {
    const b = matchBaseline(item.description, x.currency, rules.baselines);
    if (!b) return;
    compared++;
    const change = ((item.unitPrice - b.unitPrice) / b.unitPrice) * 100;
    if (change > rules.priceTolerancePct + 1e-9) {
      over.push({
        line,
        description: item.description,
        billed: item.unitPrice,
        expected: b.unitPrice,
        pct: change,
        overcharge: round2((item.unitPrice - b.unitPrice) * item.quantity),
      });
    }
  });
  return { compared, over: over.sort((a, b) => b.pct - a.pct) };
}

const normId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^(?:invoice|inv)/, "").replace(/^0+/, "");

export function findDuplicate(x: Extraction, bills: BillOnFile[]): { bill: BillOnFile; by: "number" | "amount" } | null {
  if (!x.vendorName) return null;
  const vendor = words(x.vendorName);
  const same = bills.filter((b) => overlap(words(b.vendor), vendor) >= 0.6);
  const byNumber = x.invoiceNumber ? same.find((b) => normId(b.invoiceNumber) === normId(x.invoiceNumber!)) : undefined;
  if (byNumber) return { bill: byNumber, by: "number" };
  const byAmount = same.find((b) => x.total !== null && b.currency === x.currency && Math.abs(b.total - x.total) < 0.01);
  return byAmount ? { bill: byAmount, by: "amount" } : null;
}

function mathCheck(x: Extraction): AuditCheck {
  const cur = x.currency;
  const bad = x.lineItems.flatMap((l, i) =>
    Math.abs(l.quantity * l.unitPrice - l.amount) > 0.011 + 0.0005 * Math.abs(l.quantity) ? [i] : [],
  );
  if (bad.length) {
    const l = x.lineItems[bad[0]];
    return {
      id: "math", status: "fail", lines: bad, title: "Line total doesn't add up",
      detail: `${l.description}: ${l.quantity} at ${money(l.unitPrice, cur, { unit: true })} is ${money(round2(l.quantity * l.unitPrice), cur)}, billed ${money(l.amount, cur)}.`,
    };
  }
  const sum = round2(x.lineItems.reduce((a, l) => a + l.amount, 0));
  const near = (a: number | null, b: number | null) => a !== null && b !== null && Math.abs(a - b) <= 0.05;
  if (x.lineItems.length && x.subtotal !== null && !near(sum, x.subtotal) && !near(sum, x.total)) {
    return { id: "math", status: "warn", title: "Lines don't match the subtotal", detail: `Lines add to ${money(sum, cur)}; the subtotal says ${money(x.subtotal, cur)}.` };
  }
  if (x.subtotal !== null && x.tax !== null && x.total !== null && !near(x.subtotal + x.tax, x.total)) {
    return { id: "math", status: "fail", title: "Invoice total doesn't add up", detail: `Subtotal plus tax is ${money(round2(x.subtotal + x.tax), cur)}; the total says ${money(x.total, cur)}.` };
  }
  if (!x.lineItems.length) return { id: "math", status: "skipped", title: "Math not checked", detail: "No line items were found to add up." };
  return { id: "math", status: "pass", title: "Math reconciles", detail: "Lines, tax and total all agree." };
}

function priceCheck(x: Extraction, rules: AuditRules): AuditCheck {
  const { compared, over } = priceVariances(x, rules);
  const n = x.lineItems.length;
  if (over.length) {
    const top = over[0];
    const extra = round2(over.reduce((a, v) => a + v.overcharge, 0));
    return {
      id: "price", status: "fail", lines: over.map((v) => v.line),
      title: `Unit price ${pct(top.pct)} above baseline`,
      detail: `${top.description}: ${money(top.billed, x.currency, { unit: true })} billed, ${money(top.expected, x.currency, { unit: true })} expected. ${money(extra, x.currency)} over${over.length > 1 ? ` across ${over.length} lines` : ""}.`,
    };
  }
  if (!compared) return { id: "price", status: "skipped", title: "Prices not checked", detail: "No expected unit price matches these lines. Add one in the rules." };
  return {
    id: "price", status: "pass", title: "Prices match baseline",
    detail: compared === n ? `All ${plural(n, "line")} within ${pct(rules.priceTolerancePct)}.` : `${compared} of ${n} lines compared; the rest have no baseline.`,
  };
}

export function auditInvoice(x: Extraction, rules: AuditRules): Audit {
  const checks: AuditCheck[] = [priceCheck(x, rules)];

  const dup = findDuplicate(x, rules.billsOnFile);
  if (dup?.by === "number") {
    checks.push({
      id: "duplicate", status: "fail", title: "Potential duplicate invoice number",
      detail: `${dup.bill.invoiceNumber} from ${dup.bill.vendor} was paid ${shortDate(dup.bill.paidOn)} for ${money(dup.bill.total, dup.bill.currency)}.`,
    });
  } else if (dup) {
    checks.push({
      id: "duplicate", status: "warn", title: "Same vendor and amount as a paid bill",
      detail: `${dup.bill.invoiceNumber} was paid ${shortDate(dup.bill.paidOn)} for the same ${money(dup.bill.total, dup.bill.currency)}.`,
    });
  } else {
    checks.push({ id: "duplicate", status: "pass", title: "No duplicate found", detail: `Compared with ${plural(rules.billsOnFile.length, "bill")} on file.` });
  }

  checks.push(mathCheck(x));

  const limit = money(rules.autoApproveLimit, x.currency, { trim: true });
  if (x.total === null) checks.push({ id: "limit", status: "warn", title: "No total found", detail: "The approval limit can't be applied." });
  else if (x.total > rules.autoApproveLimit) {
    checks.push({ id: "limit", status: "warn", title: `Exceeds ${limit} auto-approve limit`, detail: `Total is ${money(x.total, x.currency)}, so a manager signs off.` });
  } else checks.push({ id: "limit", status: "pass", title: "Within auto-approve limit", detail: `${money(x.total, x.currency)} of ${limit}.` });

  if (x.poNumber) checks.push({ id: "po", status: "pass", title: "PO number present", detail: x.poNumber });
  else if (rules.requirePo) checks.push({ id: "po", status: "warn", title: "PO number missing", detail: "Your rules require one on every bill." });
  else checks.push({ id: "po", status: "pass", title: "PO not required", detail: "Turned off in your rules." });

  const missing = [
    !x.vendorName && "vendor", !x.invoiceNumber && "invoice number", !x.issueDate && "issue date",
    !x.dueDate && "due date", !x.currency && "currency",
  ].filter((v): v is string => Boolean(v));
  if (missing.length) checks.push({ id: "fields", status: "warn", title: "Details missing", detail: `Not found: ${missing.join(", ")}.` });
  else if (x.dueDate! < x.issueDate!) checks.push({ id: "fields", status: "warn", title: "Due date is before issue date", detail: `Issued ${shortDate(x.issueDate)}, due ${shortDate(x.dueDate)}.` });
  else checks.push({ id: "fields", status: "pass", title: "Required details complete", detail: "Vendor, number, dates and currency." });

  const rank = { fail: 0, warn: 1, skipped: 2, pass: 3 };
  checks.sort((a, b) => rank[a.status] - rank[b.status]);
  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;
  const skipped = checks.some((c) => c.status === "skipped");

  return {
    verdict: fails ? "anomaly" : warns ? "review" : "approved",
    headline: fails
      ? "Hold payment until the vendor confirms"
      : warns
        ? "Needs a person to sign off"
        : skipped
          ? "No issues found in the checks that ran"
          : "All checks passed — ready for payment",
    checks,
  };
}
