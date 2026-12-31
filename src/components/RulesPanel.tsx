"use client";

import { useState } from "react";
import { money, shortDate } from "@/lib/format";
import type { AuditRules, PriceBaseline } from "@/lib/types";
import { ChevronIcon, PlusIcon, RemoveIcon } from "./icons";

const field = "h-9 min-w-0 rounded-lg border border-line-strong bg-ink px-2.5 text-[13px] tabular-nums transition-colors hover:border-muted/60";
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

export function RulesPanel({ rules, onChange }: { rules: AuditRules; onChange: (r: AuditRules) => void }) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<AuditRules>) => onChange({ ...rules, ...patch });
  const setBaseline = (id: string, patch: Partial<PriceBaseline>) =>
    set({ baselines: rules.baselines.map((b) => (b.id === id ? { ...b, ...patch } : b)) });

  return (
    <div className="flex min-h-11 shrink-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="rules"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center gap-2 px-3 text-left transition-colors hover:bg-raised focus-visible:-outline-offset-2"
      >
        <span className="text-sm font-medium">Approval &amp; Budget Rules</span>
        <span className="ml-auto truncate text-xs text-muted">
          {rules.autoApproveLimit.toLocaleString("en-US")} limit, {rules.requirePo ? "PO required" : "PO optional"}
        </span>
        <ChevronIcon className={`shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      <div id="rules" hidden={!open} className="max-h-80 animate-settle space-y-4 overflow-y-auto border-t border-line px-3 py-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="limit" className="mb-1 block text-xs text-muted">Auto-approve up to</label>
            <NumberField id="limit" value={rules.autoApproveLimit} onChange={(n) => set({ autoApproveLimit: n })} className={`${field} w-full`} />
          </div>
          <div>
            <label htmlFor="tolerance" className="mb-1 block text-xs text-muted">Price tolerance (%)</label>
            <NumberField id="tolerance" value={rules.priceTolerancePct} max={100} onChange={(n) => set({ priceTolerancePct: n })} className={`${field} w-full`} />
          </div>
          <p className="col-span-2 -mt-1 text-xs text-muted">The limit applies in the invoice&apos;s own currency.</p>
        </div>

        <label className="flex min-h-6 cursor-pointer items-center justify-between gap-3 text-[13px]">
          Require a PO number
          <input type="checkbox" role="switch" checked={rules.requirePo} onChange={(e) => set({ requirePo: e.target.checked })} className="peer sr-only" />
          <span className="relative h-6 w-10 rounded-full bg-line-strong transition-colors duration-200 peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform after:duration-200 peer-checked:after:translate-x-4" />
        </label>

        <fieldset>
          <legend className="mb-1.5 text-xs text-muted">Expected unit prices</legend>
          <div className="space-y-1.5">
            {rules.baselines.map((b) => (
              <div key={b.id} className="grid grid-cols-[minmax(0,1fr)_68px_76px_28px] items-center gap-1.5">
                <input aria-label="Item" value={b.item} maxLength={120} placeholder="Item name" onChange={(e) => setBaseline(b.id, { item: e.target.value })} className={field} />
                <select aria-label={`Currency for ${b.item || "new item"}`} value={b.currency} onChange={(e) => setBaseline(b.id, { currency: e.target.value })} className={`${field} px-1.5`}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <NumberField aria-label={`Expected price for ${b.item || "new item"}`} value={b.unitPrice} onChange={(n) => setBaseline(b.id, { unitPrice: n })} className={`${field} text-right`} />
                <button type="button" aria-label={`Remove ${b.item || "item"}`} onClick={() => set({ baselines: rules.baselines.filter((x) => x.id !== b.id) })} className="grid size-7 place-items-center rounded-md text-muted transition-colors hover:bg-control hover:text-white">
                  <RemoveIcon />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={rules.baselines.length >= 100}
            onClick={() => set({ baselines: [...rules.baselines, { id: crypto.randomUUID(), item: "", currency: "USD", unitPrice: 0 }] })}
            className="mt-2 flex h-8 items-center gap-1.5 rounded-md px-1.5 text-[13px] text-accent transition-colors hover:bg-control"
          >
            <PlusIcon /> Add item
          </button>
        </fieldset>

        <div>
          <p className="mb-1.5 text-xs text-muted">Bills already on file (sample data for the duplicate check)</p>
          <ul className="space-y-1 text-xs">
            {rules.billsOnFile.map((b) => (
              <li key={b.invoiceNumber} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{b.vendor}, {b.invoiceNumber}</span>
                <span className="shrink-0 text-muted tabular-nums">{money(b.total, b.currency)} paid {shortDate(b.paidOn)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
