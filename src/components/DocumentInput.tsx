"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { MAX_DOCUMENT_CHARS } from "@/lib/limits";
import type { Mark } from "@/lib/marks";

interface Props {
  value: string;
  onChange: (v: string) => void;
  marks: Mark[];
  error: string | null;
}

function highlighted(text: string, marks: Mark[]) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of marks) {
    out.push(text.slice(at, m.start));
    out.push(
      <mark key={`${m.start}-${m.tone}`} className="doc-mark" data-tone={m.tone}>
        {text.slice(m.start, m.end)}
      </mark>,
    );
    at = m.end;
  }
  out.push(text.slice(at));
  return out;
}

export function DocumentInput({ value, onChange, marks, error }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const syncScroll = () => {
    if (layer.current && field.current) {
      layer.current.style.transform = `translate(${-field.current.scrollLeft}px, ${-field.current.scrollTop}px)`;
    }
  };
  useEffect(syncScroll, [value]);

  return (
    <div className="flex min-h-72 flex-1 flex-col lg:min-h-28">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor="document" className="text-sm font-medium">
          Invoice or receipt text
        </label>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              field.current?.focus();
            }}
            className="-my-1 rounded px-1.5 py-1 text-xs text-muted transition-colors hover:text-white"
          >
            Clear
          </button>
        )}
      </div>
      <div
        className={`relative min-h-0 flex-1 overflow-hidden rounded-xl border bg-surface transition-colors focus-within:border-accent/70 ${error ? "border-bad/70" : "border-line"}`}
      >
        <div ref={layer} aria-hidden="true" className="doc-text pointer-events-none absolute top-0 left-0 text-transparent">
          {highlighted(value, marks)}
        </div>
        <textarea
          id="document"
          ref={field}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={syncScroll}
          wrap="off"
          spellCheck={false}
          autoComplete="off"
          maxLength={MAX_DOCUMENT_CHARS}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "document-error" : undefined}
          placeholder="Paste any messy invoice, bill or receipt text here."
          className="doc-text absolute inset-0 size-full resize-none bg-transparent text-[#dfe7f3] placeholder:text-muted focus-visible:outline-none"
        />
      </div>
      {error && (
        <p id="document-error" role="alert" className="mt-2 text-[13px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
