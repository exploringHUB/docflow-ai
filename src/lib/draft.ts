import { findDuplicate, priceVariances } from "./audit";
import { money, pct, round2, shortDate } from "./format";
import type { Audit, AuditRules, Draft, Extraction } from "./types";

export function buildDraft(x: Extraction, audit: Audit, rules: AuditRules): Draft {
  const ref = x.invoiceNumber ? `invoice ${x.invoiceNumber}` : "your recent invoice";
  const cur = x.currency;

  if (audit.verdict === "anomaly") {
    const points: string[] = [];
    const asks: string[] = [];
    const { over } = priceVariances(x, rules);
    for (const v of over) {
      points.push(
        `${v.description} is billed at ${money(v.billed, cur, { unit: true })} per unit. Our agreed price is ${money(v.expected, cur, { unit: true })}, so this is ${pct(v.pct)} higher (${money(v.overcharge, cur)} on this invoice).`,
      );
    }
    if (over.length) asks.push("send a corrected invoice at the agreed price, or the notice of the price change if we missed it");
    const dup = findDuplicate(x, rules.billsOnFile);
    if (dup?.by === "number") {
      points.push(`Our records show ${dup.bill.invoiceNumber} was already paid on ${shortDate(dup.bill.paidOn)} for ${money(dup.bill.total, dup.bill.currency)}.`);
      asks.push("confirm whether this is a resend of the same bill, or issue a new invoice number if it covers separate work");
    }
    const math = audit.checks.find((c) => c.id === "math" && c.status === "fail");
    if (math) {
      points.push(math.detail);
      asks.push("check the figures and send a corrected invoice");
    }
    return {
      kind: "vendor_email",
      subject: `Question about ${ref}`,
      body: `Hi ${x.vendorName ?? "there"} team,

Thanks for sending ${ref}${x.total !== null ? ` for ${money(x.total, cur)}` : ""}. Before we can release payment, we need to clear up ${points.length > 1 ? "a few points" : "one point"}:

${points.map((p) => `- ${p}`).join("\n")}

Could you please ${asks.join(", and ")}? We'll process payment as soon as this is settled.

Kind regards,
Accounts Payable`,
    };
  }

  const issues = audit.checks.filter((c) => c.status === "warn");
  const lines = [
    `Vendor: ${x.vendorName ?? "Not found"}`,
    `Invoice: ${x.invoiceNumber ?? "Not found"}${x.poNumber ? ` (PO ${x.poNumber.replace(/^PO[- ]?/i, "")})` : ""}`,
    `Amount: ${money(x.total, cur)}${x.tax ? `, including ${money(round2(x.tax), cur)} tax` : ""}`,
    `Due: ${shortDate(x.dueDate)}`,
  ].join("\n");

  return audit.verdict === "approved"
    ? {
        kind: "approval_note",
        subject: `Approved: ${x.vendorName ?? "Vendor"} ${x.invoiceNumber ?? ""}`.trim(),
        body: `${lines}

${audit.checks.filter((c) => c.status === "pass").map((c) => `- ${c.title}`).join("\n")}

This bill is within the auto-approve limit and can go into the next payment run.`,
      }
    : {
        kind: "approval_note",
        subject: `Approval needed: ${x.vendorName ?? "Vendor"} ${x.invoiceNumber ?? ""}`.trim(),
        body: `${lines}

Needs your review:
${issues.map((c) => `- ${c.title}. ${c.detail}`).join("\n")}

Reply "approved" to release it to the next payment run, or tell us what to query with the vendor.`,
      };
}
