import { findDuplicate, priceVariances } from "./audit";
import { money, pct, round2, shortDate } from "./format";
import type { Audit, AuditCheck, AuditRules, Extraction } from "./types";

/** The audit's findings in everyday words, for the screen. */
export interface Finding {
  id: string;
  tone: "bad" | "warn" | "good" | "neutral";
  title: string;
  detail?: string;
}

const paidDate = (paidOn: string, issued: string | null) => {
  const full = shortDate(paidOn);
  return issued?.slice(0, 4) === paidOn.slice(0, 4) ? full.replace(/, \d{4}$/, "") : full;
};

function problem(c: AuditCheck, x: Extraction, rules: AuditRules): Pick<Finding, "title" | "detail"> {
  switch (c.id) {
    case "duplicate": {
      const dup = findDuplicate(x, rules.billsOnFile);
      if (!dup) break;
      const paid = `${paidDate(dup.bill.paidOn, x.issueDate)} (${money(dup.bill.total, dup.bill.currency, { trim: true })})`;
      return dup.by === "number"
        ? { title: "Duplicate Bill Found", detail: `Already paid ${paid}` }
        : { title: "This Could Be a Repeat", detail: `Same amount paid ${paid}` };
    }
    case "price": {
      const { over } = priceVariances(x, rules);
      if (!over.length) break;
      const top = over[0];
      const unit = (n: number) => money(n, x.currency, { unit: true });
      const extra = money(round2(over.reduce((a, v) => a + v.overcharge, 0)), x.currency, { trim: true });
      return { title: `Price Jumped ${pct(top.pct)}`, detail: `${top.description}: was ${unit(top.expected)}, now ${unit(top.billed)}. That's ${extra} too much.` };
    }
    case "limit":
      return x.total === null
        ? { title: "No Total Found", detail: "Check the invoice before paying." }
        : { title: `Over Your ${money(rules.autoApproveLimit, x.currency, { trim: true })} Limit`, detail: "Ask a manager before paying." };
    case "math":
      return { title: "The Math Is Wrong", detail: c.detail };
    case "po":
      return { title: "No Order Number", detail: "Your rules ask for one on every bill." };
    case "fields":
      return { title: c.title === "Details missing" ? "Some Details Are Missing" : "The Dates Look Wrong", detail: c.detail };
  }
  return { title: c.title, detail: c.detail };
}

export function plainFindings(x: Extraction, audit: Audit, rules: AuditRules): Finding[] {
  const status = (id: AuditCheck["id"]) => audit.checks.find((c) => c.id === id)?.status;
  const out: Finding[] = audit.checks
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({ id: c.id, tone: c.status === "fail" ? "bad" : "warn", ...problem(c, x, rules) }));

  if (status("math") === "pass") out.push({ id: "math", tone: "good", title: "Line Items & Tax Verified" });
  if (status("price") === "pass") out.push({ id: "price", tone: "good", title: "Prices Look Right" });
  if (status("duplicate") === "pass") out.push({ id: "duplicate", tone: "good", title: "Not Paid Before" });
  if ((["limit", "po", "fields"] as const).every((id) => status(id) === "pass")) {
    out.push({ id: "rules", tone: "good", title: "Follows Your Rules" });
  }
  if (status("price") === "skipped") out.push({ id: "price", tone: "neutral", title: "No usual price to compare with" });
  if (status("math") === "skipped") out.push({ id: "math", tone: "neutral", title: "No item list to add up" });
  return out;
}

/** Money that would have been paid by mistake. A repeat bill counts once, in full. */
export function moneyCaught(x: Extraction, rules: AuditRules): number {
  const dup = findDuplicate(x, rules.billsOnFile);
  if (dup?.by === "number") return x.total ?? dup.bill.total;
  return round2(priceVariances(x, rules).over.reduce((a, v) => a + v.overcharge, 0));
}
