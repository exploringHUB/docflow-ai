"use client";

import { type RefObject, useState } from "react";
import { money, shortDate } from "@/lib/format";
import type { AuditRules, PriceBaseline } from "@/lib/types";
import { Dialog, linkButton } from "./ui";

const field = "h-11 min-w-0 rounded-lg border border-line bg-white px-3 text-[15px] tabular-nums transition-colors hover:border-[#c9ced6] focus-visible:outline-offset-0";
const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "NZD", "CAD", "SGD", "CHF"];

/** Keeps what was typed (including "" and "0.") while passing a real number up. */
function NumberField({ value, onChange, max = 1e9, ...rest }: { value: number; onChange: (n: number) => void; max?: number; id?: string; className?: string; "aria-label"?: string }) {
  const [raw, setRaw] = useState(String(value));
  return (
    <input
      {...rest}
      inputMode="decimal"
      value={raw}
      onChange={(e) => {
        const next = e.target.value;
        if (!/^\d*\.?\d*$/.test(next)) return;
        setRaw(next);
        onChange(Math.min(Number(next) || 0, max));
      }}
      onBlur={() => setRaw(String(value))}
    />
  );
}

export function RulesDialog({ dialogRef, rules, onChange }: { dialogRef: RefObject<HTMLDialogElement | null>; rules: AuditRules; onChange: (r: AuditRules) => void }) {
  const set = (patch: Partial<AuditRules>) => onChange({ ...rules, ...patch });
  const setPrice = (id: string, patch: Partial<PriceBaseline>) => set({ baselines: rules.baselines.map((b) => (b.id === id ? { ...b, ...patch } : b)) });

  return (
    <Dialog dialogRef={dialogRef} title="What should we check?">
      <div className="space-y-6 text-[15px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="limit">Ask a manager if a bill is over</label>
            <NumberField id="limit" value={rules.autoApproveLimit} onChange={(n) => set({ autoApproveLimit: n })} className={`${field} w-28 text-right`} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="tolerance">Warn me if a price goes up more than (%)</label>
            <NumberField id="tolerance" value={rules.priceTolerancePct} max={100} onChange={(n) => set({ priceTolerancePct: n })} className={`${field} w-28 text-right`} />
          </div>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
            Every bill needs an order number (PO)
            <input type="checkbox" role="switch" checked={rules.requirePo} onChange={(e) => set({ requirePo: e.target.checked })} className="peer sr-only" />
            <span className="relative h-7 w-12 shrink-0 rounded-full bg-[#cbd2dc] transition-colors duration-200 peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary after:absolute after:top-0.5 after:left-0.5 after:size-6 after:rounded-full after:bg-white after:transition-transform after:duration-200 peer-checked:after:translate-x-5" />
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 font-semibold">Prices you usually pay</legend>
          <div className="space-y-2">
            {rules.baselines.map((b) => (
              <div key={b.id} className="grid grid-cols-[minmax(0,1fr)_74px_78px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_78px_84px_72px]">
                <input aria-label="Item" value={b.item} maxLength={120} placeholder="Item name" onChange={(e) => setPrice(b.id, { item: e.target.value })} className={field} />
                <select aria-label={`Currency for ${b.item || "new item"}`} value={b.currency} onChange={(e) => setPrice(b.id, { currency: e.target.value })} className={`${field} px-2`}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <NumberField aria-label={`Usual price for ${b.item || "new item"}`} value={b.unitPrice} onChange={(n) => setPrice(b.id, { unitPrice: n })} className={`${field} text-right`} />
                <button type="button" aria-label={`Remove ${b.item || "item"}`} onClick={() => set({ baselines: rules.baselines.filter((r) => r.id !== b.id) })} className={`${linkButton} col-start-3 justify-self-end text-sm text-muted sm:col-start-4`}>Remove</button>
              </div>
            ))}
          </div>
          <button type="button" disabled={rules.baselines.length >= 100} onClick={() => set({ baselines: [...rules.baselines, { id: crypto.randomUUID(), item: "", currency: "USD", unitPrice: 0 }] })} className={`${linkButton} mt-2`}>
            Add an item
          </button>
        </fieldset>

        <div>
          <h3 className="mb-2 font-semibold">Bills already paid (examples)</h3>
          <ul className="space-y-1.5 text-sm">
            {rules.billsOnFile.map((b) => (
              <li key={b.invoiceNumber} className="flex flex-wrap justify-between gap-x-4">
                <span>{b.vendor}, {b.invoiceNumber}</span>
                <span className="text-muted tabular-nums">{money(b.total, b.currency)}, {shortDate(b.paidOn)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
