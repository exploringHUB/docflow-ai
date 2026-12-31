import { round2 } from "./format";
import type { Extraction, LineItem } from "./types";

/**
 * Demo Mode's document reader. It is a real parser, not canned output: the
 * three samples and any pasted text go through exactly the same code.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const DATE_SRC = [
  String.raw`\d{4}-\d{2}-\d{2}`,
  String.raw`\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2})(?!\d)`,
  String.raw`\d{1,2}(?:st|nd|rd|th)?[ -]${MON}\.?,?[ -]\d{4}`,
  String.raw`${MON}\.? \d{1,2}(?:st|nd|rd|th)?,? \d{4}`,
].join("|");
const dateRe = () => new RegExp(String.raw`(?<![\w])(?:${DATE_SRC})`, "gi");

const ISO_CODES = "USD|EUR|GBP|AUD|NZD|CAD|SGD|CHF|SEK|NOK|DKK|MYR|HKD|JPY|PLN|ZAR|INR|AED";
const CURRENCY_SRC = String.raw`(?:US|AU|NZ|CA|HK|C|A|S)?\$|[€£]|\b(?:${ISO_CODES})(?=\b|\d)|\bRM(?=\s?\d)`;
const currencyRe = () => new RegExp(CURRENCY_SRC, "g");
const blank = (s: string) => " ".repeat(s.length);

/* ---------- numbers ---------- */

function usesCommaDecimals(text: string) {
  const t = text.replace(dateRe(), blank);
  const comma = t.match(/\d,\d{2}(?![\d,.])/g)?.length ?? 0;
  const dot = t.match(/\d\.\d{2}(?![\d,.])/g)?.length ?? 0;
  return comma > dot;
}

export function parseAmount(raw: string, commaDecimal = false): number {
  let s = raw.replace(/['\u00a0\u202f\s]/g, "");
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  else if (/^-?\d+\.\d{1,2}$/.test(s)) {
    // Already a plain decimal.
  } else if (commaDecimal) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  return Number(s);
}

interface Token {
  value: number;
  start: number;
  end: number;
  decimals: boolean;
}

/** Numbers in a line, ignoring dates, percentages and digits inside words ("12x9"). */
function numbersIn(line: string, commaDecimal: boolean): Token[] {
  const clean = line
    .replace(dateRe(), blank)
    .replace(/\d+(?:[.,]\d+)?\s?%/g, blank)
    .replace(currencyRe(), blank)
    .replace(/(?<=\d)\s?(?:hrs?|hours?|days?|pcs|ea|each|units?|x|×)(?=\s|$)/gi, blank);
  const out: Token[] = [];
  for (const m of clean.matchAll(/(?<![\w.,/#-])-?\d[\d.,'\u00a0\u202f]*(?!\w)/g)) {
    const raw = m[0].replace(/[.,'\u00a0\u202f]+$/, "");
    const value = parseAmount(raw, commaDecimal);
    if (Number.isFinite(value)) {
      out.push({ value, start: m.index, end: m.index + raw.length, decimals: /[.,]\d{1,4}$/.test(raw) && !Number.isNaN(value) });
    }
  }
  return out;
}

/* ---------- dates ---------- */

function toIso(raw: string, monthFirst: boolean): string | null {
  const s = raw.toLowerCase();
  let y: number, m: number, d: number;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const num = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
  else if (num) {
    const [a, b] = [+num[1], +num[2]];
    y = +num[3] < 100 ? 2000 + +num[3] : +num[3];
    const mdy = a > 12 ? false : b > 12 ? true : monthFirst;
    [m, d] = mdy ? [a, b] : [b, a];
  } else {
    m = MONTHS.indexOf(s.match(/[a-z]{3,}/)?.find(Boolean)?.slice(0, 3) ?? "") + 1;
    y = +(s.match(/\d{4}/)?.[0] ?? 0);
    d = +(s.replace(/\d{4}/, "").match(/\d{1,2}/)?.[0] ?? 0);
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

function findDates(text: string, monthFirst: boolean) {
  const after = (label: RegExp) => {
    for (const m of text.matchAll(label)) {
      const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
      const hit = rest.match(new RegExp(String.raw`^[\s:.\-|]*(?:on|by|is|before)?\s*(${DATE_SRC})`, "i"));
      if (hit) {
        const iso = toIso(hit[1], monthFirst);
        if (iso) return iso;
      }
    }
    return null;
  };
  let dueDate = after(/\b(?:payment\s+due|due\s+date|due|pay(?:able)?\s+(?:by|before)|fällig(?:\s+am)?|échéance)\b/gi);
  let issueDate =
    after(/\b(?:invoice\s+date|date\s+of\s+issue|issue\s+date|issued?|bill\s+date|dated|rechnungsdatum)\b/gi) ??
    after(/(?<!due\s)(?<!delivery\s)(?<!order\s)(?<!service\s)\bdate\b/gi);
  if (!issueDate) {
    for (const m of text.matchAll(dateRe())) {
      const iso = toIso(m[0], monthFirst);
      if (iso && iso !== dueDate) {
        issueDate = iso;
        break;
      }
    }
  }
  if (!dueDate && issueDate) {
    const net = text.match(/\bnet\s*(\d{1,3})\b(?!\s*[.,]\d)/i) ?? text.match(/\b(\d{1,3})\s+days\b/i);
    if (net) {
      const d = new Date(`${issueDate}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + Number(net[1]));
      dueDate = d.toISOString().slice(0, 10);
    }
  }
  return { issueDate, dueDate };
}

/* ---------- identifiers ---------- */

const ID = String.raw`((?:INV|BILL|REC|SI|CN|PO)[ ]\d[\w/-]*|[\w/-]*\d[\w/-]*)`;
const isDate = (s: string) => new RegExp(`^(?:${DATE_SRC})$`, "i").test(s);

function firstId(text: string, patterns: RegExp[]) {
  for (const re of patterns) {
    for (const m of text.matchAll(re)) if (m[1] && !isDate(m[1])) return m[1].trim();
  }
  return null;
}

const findInvoiceNumber = (text: string) =>
  firstId(text, [
    new RegExp(String.raw`\b(?:invoice|inv|bill|receipt|rechnungs?|facture)\.?[ \t]*(?:(?:no|nr|num|number|nummer|id|ref)\b|n°|#)[ \t.:#-]*${ID}`, "gi"),
    /\b((?:INV|SI)[- ]?\d[\w/-]*)/gi,
    new RegExp(String.raw`\b(?:invoice|receipt|rechnung|facture)[ \t]*[:#]?[ \t]*${ID}`, "gi"),
  ]);

const findPo = (text: string) =>
  firstId(text, [
    /\b(PO-\d[\w-]*)/gi,
    new RegExp(String.raw`\b(?:P\.?O\.?|purchase\s+order)(?!\w)(?![ \t]*box)[ \t]*(?:(?:no|number|num|ref)\b|#)?[ \t.:#-]*${ID}`, "gi"),
  ]);

/* ---------- currency and vendor ---------- */

function findCurrency(text: string): string | null {
  const counts = new Map<string, number>();
  for (const m of text.matchAll(new RegExp(String.raw`\b(${ISO_CODES})(?=\b|\d)`, "g"))) {
    counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (top) return top[0];
  if (/AU?\$/.test(text)) return "AUD";
  if (/NZ\$/.test(text)) return "NZD";
  if (/CA?\$/.test(text)) return "CAD";
  if (/€/.test(text)) return "EUR";
  if (/£/.test(text)) return "GBP";
  if (/\bRM\s?\d/.test(text)) return "MYR";
  if (/\$/.test(text)) return /\b(?:ABN|Pty)\b/.test(text) ? "AUD" : "USD";
  return null;
}

const COMPANY = /\b(?:inc|llc|ltd|limited|pty|gmbh|co|corp|corporation|company|plc|llp|b\.?v|s\.?a\.?r\.?l|s\.?r\.?l|aps|ab|oy|ag|sas)\b\.?/i;
const RECIPIENT = /^\W*(?:bill(?:ed)?\s+to|ship\s+to|sold\s+to|to|attn|attention|customer|client|deliver\s+to)\b/i;
const NOT_VENDOR =
  /^\W*(?:tax\s+invoice|invoice|bill|receipt|fwd?|re|subject|date|due|hi|hello|dear|from|sent|to|po|item|description|qty|page|resend\w*)\b/i;

function findVendor(lines: string[]): string | null {
  const tidy = (s: string) => s.replace(/<[^>]*>/g, "").split(/\s{3,}|\t|\|/)[0].replace(/^[\W_]+|[\s,;:|-]+$/g, "").trim();
  for (const l of lines) {
    const m = l.match(/^\W*(?:vendor|supplier|bill(?:ed)?\s+from|billed\s+by|seller|remit\s+to|pay(?:able)?\s+to|account\s+name)\s*[:\-]\s*(.+)$/i);
    if (m && tidy(m[1])) return tidy(m[1]);
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!COMPANY.test(l) || RECIPIENT.test(l) || /@/.test(l) || l.trim().length > 70) continue;
    if (i > 0 && RECIPIENT.test(lines[i - 1]) && lines[i - 1].replace(RECIPIENT, "").replace(/\W/g, "") === "") continue;
    const name = tidy(l.replace(/^\s*from\s*:/i, ""));
    if (name) return name;
  }
  const from = lines.map((l) => l.match(/^\W*from\s*:\s*(.+)$/i)?.[1]).find(Boolean);
  if (from) {
    const name = tidy(from);
    if (name && !/^(?:accounts?|billing|invoices?|finance|no-?reply)\b/i.test(name) && !name.includes("@")) return name;
  }
  const first = lines.find((l) => /[a-z]{3}/i.test(l) && !NOT_VENDOR.test(l) && !RECIPIENT.test(l) && l.trim().length <= 60 && !/[?!@]/.test(l));
  return first ? tidy(first) || null : null;
}

/* ---------- totals ---------- */

const ANY_LABEL = /\b(?:sub[-\s]?total|total|vat|gst|hst|mwst|tva|tax|balance|amount\s+due)\b/i;

function amountsFor(lines: string[], label: RegExp, comma: boolean, moneyOnly = false): number[] {
  const found: number[] = [];
  lines.forEach((line, i) => {
    const m = label.exec(line);
    if (!m) return;
    const from = m.index + m[0].length;
    let segment = line.slice(from);
    const next = ANY_LABEL.exec(segment);
    if (next && numbersIn(segment.slice(0, next.index), comma).length) segment = segment.slice(0, next.index);
    // "1 234,56": on a totals line a spaced thousands group is unambiguous.
    segment = segment.replace(/(\d{1,3}) (?=\d{3}[.,]\d{2}(?!\d))/g, "$1\u00a0");
    let tokens = numbersIn(segment, comma);
    if (!tokens.length && lines[i + 1] && !/[a-z]{4}/i.test(lines[i + 1])) tokens = numbersIn(lines[i + 1], comma);
    const t = tokens.at(-1);
    if (t && (!moneyOnly || t.decimals || currencyRe().test(segment))) found.push(t.value);
  });
  return found;
}

function findTotals(lines: string[], comma: boolean) {
  const first = (...res: RegExp[]) => {
    for (const re of res) {
      const hit = amountsFor(lines, re, comma).at(-1);
      if (hit !== undefined) return hit;
    }
    return null;
  };
  const subtotal = first(
    /\bsub[-\s]?total\b|\bzwischensumme\b/i,
    /\b(?:net\s+(?:total|amount)|total\s+(?:net|excl?\w*|before\s+tax)|nettobetrag|total\s+ht)\b/i,
  );
  const total = first(
    /\b(?:grand\s+total|invoice\s+total|total\s+(?:due|payable|amount|incl?\w*|ttc)|gesamtbetrag)\b/i,
    /(?<!sub[-\s]?)(?<!net\s)\btotal\b(?!\s*(?:gst|vat|tax|hours|hrs|qty|items|excl?|ex|net|before|ht)\b)/i,
    /\b(?:amount\s+(?:due|payable)|balance\s+due)\b/i,
  );
  const taxes = amountsFor(
    lines,
    /(?<!(?:incl?|including|excl?|excluding|before|ex|plus)\W{0,3})\b(?:sales\s+tax|vat|gst|hst|pst|mwst|ust|tva|tax)\b(?!\s*(?:invoice|no|nr|number|id|reg\w*|point|date)\b)/i,
    comma,
    true,
  );
  return { subtotal, total, tax: taxes.length ? round2(taxes.reduce((a, b) => a + b, 0)) : null };
}

/* ---------- line items ---------- */

const SUMMARY_START =
  /^\W*(?:sub[-\s]?total|grand\s+total|invoice\s+total|total|balance|amount|net\s+(?:total|amount)|vat|gst|hst|mwst|tva|sales\s+tax|tax\s*(?:[:(@\d$€£]|rate|total|amount|$)|paid|zwischensumme|gesamt|netto)/i;
const NOT_AN_ITEM =
  /\b(?:sub[-\s]?total|total|balance|due|paid|payment|vat|gst|tax|iban|bsb|swift|account|acct|invoice|phone|tel|terms|change|cash|visa|mastercard|remit|bank)\b/i;

function cleanDescription(s: string) {
  return s
    .replace(currencyRe(), " ")
    .replace(/^[\s>*•|\-–]+/, "")
    .replace(/^\d{1,3}[.)]\s+/, "")
    .replace(/[\s|:@×,;–-]+$/, "")
    .replace(/\s{2,}|\t|\s*\|\s*/g, " ")
    .trim();
}

function parseLine(line: string, comma: boolean): { item: LineItem; sure: boolean } | null {
  if (SUMMARY_START.test(line)) return null;
  const t = numbersIn(line, comma);
  const describe = (start: number, end: number) => {
    const before = cleanDescription(line.slice(0, start));
    return /[a-z]{2}/i.test(before) ? before : cleanDescription(line.slice(end).replace(/[\d.,]+/g, " "));
  };
  const make = (q: Token, p: Token, amount: number) => {
    // "price qty amount" column order
    const [qty, price] = q.decimals && !p.decimals ? [p, q] : [q, p];
    const middle = cleanDescription(line.slice(q.end, p.start).replace(/^\s*(?:hrs?|hours?|days?|pcs|ea|each|units?|x|×)\b/i, ""));
    let description = describe(q.start, p.end);
    if (!/[a-z]{2}/i.test(cleanDescription(line.slice(0, q.start))) && /[a-z]{3}/i.test(middle)) description = middle;
    return /[a-z]{2}/i.test(description)
      ? { item: { description, quantity: qty.value, unitPrice: price.value, amount: round2(amount) }, sure: true }
      : null;
  };

  // quantity x price = amount, verified by arithmetic
  const rate = line.match(/(\d+(?:[.,]\d+)?)\s?%/);
  const gross = rate ? 1 + parseAmount(rate[1]) / 100 : null;
  for (let k = t.length - 1; k >= 2; k--) {
    for (let j = k - 1; j >= 1; j--) {
      for (let i = j - 1; i >= 0; i--) {
        const product = t[i].value * t[j].value;
        const slack = 0.011 + 0.0005 * Math.abs(t[i].value);
        if (product !== 0 && Math.abs(product - t[k].value) <= slack) return make(t[i], t[j], t[k].value);
        if (gross && product !== 0 && Math.abs(product * gross - t[k].value) <= slack) return make(t[i], t[j], product);
      }
    }
  }
  // Same three columns, but the vendor's arithmetic is off: keep it so the audit can flag it.
  if (t.length >= 3 && t.at(-1)!.decimals && t.at(-2)!.decimals && t.at(-3)!.value > 0) {
    return make(t.at(-3)!, t.at(-2)!, t.at(-1)!.value);
  }
  // "3 x $40" or "14 hrs @ 95.00" with no amount column
  if (t.length === 2 && /[@×]|\bx\b|\bat\b|\d\s?x\s/i.test(line.slice(t[0].end, t[1].start + 1))) {
    return make(t[0], t[1], t[0].value * t[1].value);
  }
  // "Description .... 45.00"
  const last = t.at(-1);
  if (!last || NOT_AN_ITEM.test(line)) return null;
  const tail = line.slice(last.end).replace(currencyRe(), "").trim();
  const isMoney = last.decimals || new RegExp(`(?:${CURRENCY_SRC})\\s*$`).test(line.slice(0, last.start));
  if (!isMoney || tail) return null;
  const description = cleanDescription(line.slice(0, last.start));
  if (!/[a-z]{3}/i.test(description) || description.length > 80) return null;
  return { item: { description, quantity: 1, unitPrice: last.value, amount: last.value }, sure: false };
}

/* ---------- entry point ---------- */

export function parseInvoice(input: string): Extraction {
  const text = input.replace(/\r\n?/g, "\n").replace(/^[ \t]*>+ ?/gm, "");
  const lines = text.split("\n").filter((l) => l.trim());
  const comma = usesCommaDecimals(text);
  const currency = findCurrency(text);
  const totals = findTotals(lines, comma);
  let { subtotal, tax, total } = totals;

  const parsed = lines.map((l) => parseLine(l, comma)).filter((x) => x !== null);
  const sum = (xs: typeof parsed) => round2(xs.reduce((a, x) => a + x.item.amount, 0));
  const sure = parsed.filter((x) => x.sure);
  const matches = (n: number) => [subtotal, total].some((t) => t !== null && Math.abs(t - n) < 0.02);
  const kept = !matches(sum(parsed)) && sure.length && matches(sum(sure)) ? sure : parsed;
  const lineItems = kept.map((x) => x.item);

  // Only fill a blank when the other figures on the document determine it.
  const lineSum = lineItems.length ? sum(kept) : null;
  if (total === null && subtotal !== null) total = round2(subtotal + (tax ?? 0));
  if (total === null && lineSum !== null) total = round2(lineSum + (tax ?? 0));
  if (subtotal === null && total !== null) subtotal = tax !== null ? round2(total - tax) : lineSum !== null && lineSum <= total ? lineSum : null;
  if (tax === null && subtotal !== null && total !== null && total >= subtotal) tax = round2(total - subtotal);

  return {
    vendorName: findVendor(lines),
    invoiceNumber: findInvoiceNumber(text),
    ...findDates(text, currency === "USD"),
    poNumber: findPo(text),
    currency,
    subtotal,
    tax,
    total,
    lineItems,
  };
}

/** True when there is enough here to audit at all. */
export const isReadable = (x: Extraction) => x.total !== null || x.lineItems.length > 0;
