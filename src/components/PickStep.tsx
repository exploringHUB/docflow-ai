"use client";

import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { money } from "@/lib/format";
import { MAX_DOCUMENT_CHARS } from "@/lib/limits";
import type { Mark } from "@/lib/marks";
import { parseInvoice } from "@/lib/parser";
import { SAMPLES, type Sample } from "@/lib/samples";
import { ArrowIcon, BoxesIcon, SpinnerIcon } from "./icons";
import { linkButton, primaryButton, StepCard } from "./ui";

interface Props {
  sample: Sample | null;
  text: string;
  editing: boolean;
  running: boolean;
  error: string | null;
  marks: Mark[];
  onPick: (s: Sample) => void;
  onEdit: (text: string) => void;
  onShowText: () => void;
  onPaste: () => void;
  onRun: () => void;
}

function highlighted(text: string, marks: Mark[]) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of marks) {
    out.push(text.slice(at, m.start));
    out.push(<mark key={`${m.start}-${m.tone}`} className="doc-mark" data-tone={m.tone}>{text.slice(m.start, m.end)}</mark>);
    at = m.end;
  }
  out.push(text.slice(at));
  return out;
}

export function PickStep({ sample, text, editing, running, error, marks, onPick, onEdit, onShowText, onPaste, onRun }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const preview = useMemo(() => (sample ? parseInvoice(sample.text) : null), [sample]);

  const syncScroll = () => {
    if (layer.current && field.current) {
      layer.current.style.transform = `translate(${-field.current.scrollLeft}px, ${-field.current.scrollTop}px)`;
    }
  };
  useEffect(syncScroll, [text, editing]);
  useEffect(() => {
    if (editing) field.current?.focus({ preventScroll: true });
  }, [editing, sample]);

  return (
    <StepCard step={1} title="Pick an invoice">
      <div role="group" aria-label="Example invoices" className="grid grid-cols-3 gap-1.5">
        {SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === sample?.id}
            onClick={() => onPick(s)}
            className={`min-h-12 rounded-lg border px-1 text-sm font-medium transition-colors ${
              s.id === sample?.id ? "border-primary/40 bg-primary-soft text-primary-dark" : "border-line bg-white hover:bg-page"
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {preview && !editing ? (
        <div className="mt-5 rounded-xl border border-line px-4">
          <div className="flex min-h-[84px] items-center gap-3 border-b border-line py-3">
            <BoxesIcon />
            <p className="min-w-0 flex-1 text-lg leading-snug font-semibold text-balance">{preview.vendorName}</p>
            <p className="flex shrink-0 items-center gap-2 text-sm text-body">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
              {preview.invoiceNumber}
            </p>
          </div>
          <p className="flex min-h-[78px] items-center justify-between gap-3 text-lg font-semibold">
            Invoice Total
            <span className="text-xl tabular-nums">{money(preview.total, preview.currency)}</span>
          </p>
        </div>
      ) : (
        <div className="mt-5">
          <label htmlFor="document" className="mb-1.5 block text-[15px] font-medium">{sample ? "The full invoice" : "Paste your invoice here"}</label>
          <div className={`relative h-48 short:h-40 overflow-hidden rounded-xl border bg-white focus-within:border-primary ${error ? "border-[#dc2626]" : "border-line"}`}>
            <div ref={layer} aria-hidden="true" className="doc-text pointer-events-none absolute top-0 left-0 text-transparent">{highlighted(text, marks)}</div>
            <textarea
              id="document"
              ref={field}
              value={text}
              onChange={(e) => onEdit(e.target.value)}
              onScroll={syncScroll}
              wrap="off"
              spellCheck={false}
              autoComplete="off"
              maxLength={MAX_DOCUMENT_CHARS}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "document-error" : undefined}
              placeholder="Copy the words from any bill or receipt."
              className="doc-text absolute inset-0 size-full resize-none bg-transparent text-body placeholder:text-muted focus-visible:outline-none"
            />
          </div>
        </div>
      )}
      {error && <p id="document-error" role="alert" className="mt-2 text-sm text-[#b91c1c]">{error}</p>}

      <button type="button" disabled={running || !text.trim()} onClick={onRun} className={`${primaryButton} mt-6`}>
        {running ? <>Checking… <SpinnerIcon /></> : <>Scan &amp; Check for Mistakes <ArrowIcon /></>}
      </button>

      <div className="mt-auto flex flex-wrap justify-between gap-x-4 pt-4 short:pt-2">
        {sample && !editing ? <button type="button" onClick={onShowText} className={linkButton}>See full invoice</button> : <span />}
        {(sample || !editing) && <button type="button" onClick={onPaste} className={linkButton}>Paste my own invoice</button>}
      </div>
    </StepCard>
  );
}
