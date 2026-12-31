import type { Audit, Extraction } from "./types";

export interface Mark {
  start: number;
  end: number;
  tone: "read" | "flag";
}

/** Finds where the extracted values sit in the original text, to highlight them in place. */
export function findMarks(text: string, x?: Extraction, audit?: Audit): Mark[] {
  if (!x) return [];
  const marks: Mark[] = [];
  const add = (start: number, end: number, tone: Mark["tone"]) => {
    if (start >= 0 && end > start && !marks.some((m) => start < m.end && end > m.start)) marks.push({ start, end, tone });
  };
  const flagged = new Set(audit?.checks.flatMap((c) => (c.status === "fail" ? (c.lines ?? []) : [])));
  const duplicate = audit?.checks.some((c) => c.id === "duplicate" && c.status !== "pass");
  const lower = text.toLowerCase();

  let from = 0;
  x.lineItems.forEach((item, i) => {
    const key = item.description.toLowerCase();
    let at = lower.indexOf(key, from);
    if (at < 0) at = lower.indexOf(key);
    if (at < 0) return;
    const lineEnd = text.indexOf("\n", at);
    const end = lineEnd < 0 ? text.length : lineEnd;
    from = end;
    add(at, at + text.slice(at, end).trimEnd().length, flagged.has(i) ? "flag" : "read");
  });

  const value = (s: string | null, tone: Mark["tone"] = "read") => {
    if (!s) return;
    const at = lower.indexOf(s.toLowerCase());
    if (at >= 0) add(at, at + s.length, tone);
  };
  value(x.vendorName);
  value(x.invoiceNumber, duplicate ? "flag" : "read");
  value(x.poNumber);

  for (const n of [x.total, x.tax, x.subtotal]) {
    if (n === null) continue;
    const plain = n.toFixed(2);
    const en = n.toLocaleString("en-US", { minimumFractionDigits: 2 });
    const eu = n.toLocaleString("de-DE", { minimumFractionDigits: 2 });
    for (const s of [en, plain, eu]) {
      const at = text.lastIndexOf(s);
      if (at >= 0 && !/\d/.test(text[at - 1] ?? "")) {
        add(at, at + s.length, "read");
        break;
      }
    }
  }
  return marks.sort((a, b) => a.start - b.start);
}
