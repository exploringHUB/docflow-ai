export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function money(value: number | null, currency: string | null, opts: { trim?: boolean; unit?: boolean } = {}) {
  if (value === null) return "–";
  const whole = opts.trim && Number.isInteger(value);
  const digits = {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : opts.unit ? 4 : 2,
  };
  if (currency) {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency, ...digits }).format(value);
    } catch {
      // Unknown currency code: fall through to a plain number.
    }
  }
  return new Intl.NumberFormat("en-US", digits).format(value);
}

export function shortDate(iso: string | null) {
  if (!iso) return "–";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
}

export const pct = (n: number) => `${Number(n.toFixed(1))}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
