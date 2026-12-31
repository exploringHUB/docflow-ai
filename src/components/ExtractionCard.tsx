import { money, shortDate } from "@/lib/format";
import type { Audit, Extraction } from "@/lib/types";
import { Card } from "./Card";
import type { StepState } from "./Pipeline";

function Field({ label, value, wide, flag }: { label: string; value: string | null; wide?: boolean; flag?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`truncate text-[13px] font-medium ${value ? (flag ? "text-bad" : "") : "text-muted"}`} title={value ?? undefined}>
        {value ?? "Not found"}
      </dd>
    </div>
  );
}

export function ExtractionCard({ state, extraction: x, audit }: { state: StepState; extraction?: Extraction; audit?: Audit }) {
  const flagged = new Set(audit?.checks.flatMap((c) => (c.status === "fail" ? (c.lines ?? []) : [])));
  const duplicate = audit?.checks.some((c) => c.id === "duplicate" && c.status === "fail");

  return (
    <Card title="Structured Extraction" hint="Vendor, dates, PO, totals and a clean line item table, pulled from the raw text." state={state} ready={Boolean(x)}>
      {x && (
        <>
          <dl className="grid shrink-0 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            <Field label="Vendor" value={x.vendorName} wide />
            <Field label="Invoice #" value={x.invoiceNumber} flag={duplicate} />
            <Field label="PO #" value={x.poNumber} />
            <Field label="Issue date" value={x.issueDate && shortDate(x.issueDate)} />
            <Field label="Due date" value={x.dueDate && shortDate(x.dueDate)} />
            <Field label="Currency" value={x.currency} />
          </dl>

          <div className="mt-2.5 min-h-0 flex-1 overflow-auto border-t border-line" tabIndex={0} role="region" aria-label="Line items">
            {x.lineItems.length ? (
              <table className="w-full text-[13px] tabular-nums">
                <thead className="sticky top-0 bg-raised text-xs text-muted">
                  <tr>
                    <th scope="col" className="py-1.5 pr-3 text-left font-normal">Description</th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-normal">Qty</th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-normal">Unit price</th>
                    <th scope="col" className="py-1.5 text-right font-normal">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {x.lineItems.map((l, i) => (
                    <tr key={i} className={`border-t border-line/70 transition-colors duration-500 ${flagged.has(i) ? "bg-bad/10" : ""}`}>
                      <td className="max-w-0 truncate py-1 pr-3" style={{ width: "55%" }} title={l.description}>{l.description}</td>
                      <td className="py-1 pr-3 text-right">{l.quantity.toLocaleString("en-US")}</td>
                      <td className={`py-1 pr-3 text-right ${flagged.has(i) ? "font-semibold text-bad" : ""}`}>{money(l.unitPrice, x.currency, { unit: true })}</td>
                      <td className="py-1 text-right">{money(l.amount, x.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-3 text-[13px] text-muted">No separate line items in this document.</p>
            )}
          </div>

          <dl className="flex shrink-0 items-baseline justify-end gap-5 border-t border-line-strong pt-2 text-[13px] tabular-nums">
            <div className="flex gap-2"><dt className="text-muted">Subtotal</dt><dd>{money(x.subtotal, x.currency)}</dd></div>
            <div className="flex gap-2"><dt className="text-muted">Tax</dt><dd>{money(x.tax, x.currency)}</dd></div>
            <div className="flex gap-2 text-[15px] font-semibold"><dt>Total</dt><dd>{money(x.total, x.currency)}</dd></div>
          </dl>
        </>
      )}
    </Card>
  );
}
