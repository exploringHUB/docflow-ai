"use client";

import { useEffect, useRef, useState } from "react";
import { buildCsv, csvFilename, type LedgerFormat } from "@/lib/export";
import { money, shortDate } from "@/lib/format";
import type { Draft, Extraction, LedgerRow } from "@/lib/types";
import { Card } from "./Card";
import { CheckIcon, CopyIcon, DownloadIcon } from "./icons";
import type { StepState } from "./Pipeline";

const button = "flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors";
const STATUS_COLOR = { "Ready to pay": "text-good", "Needs approval": "text-warn", "On hold": "text-bad" };

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is blocked on plain http and in some embeds.
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.append(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

interface Props {
  state: StepState;
  extraction?: Extraction;
  ledger?: LedgerRow;
  draft?: Draft;
}

export function ExportCard({ state, extraction, ledger, draft }: Props) {
  const [format, setFormat] = useState<LedgerFormat>("xero");
  const [feedback, setFeedback] = useState<"downloaded" | "copied" | "copy-failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (f: NonNullable<typeof feedback>) => {
    setFeedback(f);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(null), 2200);
  };

  const download = () => {
    if (!extraction || !ledger) return;
    const url = URL.createObjectURL(new Blob([buildCsv(extraction, ledger, format)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename(ledger, format);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash("downloaded");
  };

  const ready = Boolean(ledger && draft);
  return (
    <Card
      title="Accounting Export"
      hint="A ledger row you can import into Xero or QuickBooks, plus the message to send next."
      state={state}
      ready={ready}
      actions={
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Export format" className="flex rounded-lg bg-ink p-0.5">
            {(["xero", "quickbooks"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={format === f}
                onClick={() => setFormat(f)}
                className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${format === f ? "bg-control text-white" : "text-muted hover:text-white"}`}
              >
                {f === "xero" ? "Xero" : "QuickBooks"}
              </button>
            ))}
          </div>
          <button type="button" onClick={download} className={`${button} bg-white text-ink hover:bg-[#dbe7f5]`}>
            {feedback === "downloaded" ? <CheckIcon /> : <DownloadIcon />}
            {feedback === "downloaded" ? "Downloaded" : "Download CSV"}
          </button>
        </div>
      }
    >
      {ledger && draft && (
        <>
          <div className="shrink-0 overflow-x-auto" tabIndex={0} role="region" aria-label="Ledger row">
            <table className="w-full text-xs whitespace-nowrap tabular-nums">
              <thead className="text-muted">
                <tr>
                  {["Date", "Reference", "Account"].map((h) => <th key={h} scope="col" className="py-1 pr-2.5 text-left font-normal"><span className={h === "Account" ? "inline-block min-w-12" : ""}>{h}</span></th>)}
                  {["Net", "Tax", "Total"].map((h) => <th key={h} scope="col" className="py-1 pr-2.5 text-right font-normal">{h}</th>)}
                  <th scope="col" className="py-1 text-right font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-y border-line">
                  <td className="py-1.5 pr-2.5">{shortDate(ledger.date)}</td>
                  <td className="py-1.5 pr-2.5">{ledger.reference || "–"}</td>
                  <td className="w-full max-w-0 truncate py-1.5 pr-2.5" title={`${ledger.accountCode} ${ledger.accountName} (suggested)`}>{ledger.accountCode} {ledger.accountName}</td>
                  <td className="py-1.5 pr-2.5 text-right">{money(ledger.net, null)}</td>
                  <td className="py-1.5 pr-2.5 text-right">{money(ledger.tax, null)}</td>
                  <td className="py-1.5 pr-2.5 text-right font-semibold">{money(ledger.total, ledger.currency)}</td>
                  <td className={`py-1.5 text-right font-medium ${STATUS_COLOR[ledger.status]}`}>{ledger.status}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-2.5 flex shrink-0 items-center justify-between gap-3">
            <h3 className="min-w-0 truncate text-[13px] font-medium" title={draft.subject}>
              <span className="text-muted">{draft.kind === "vendor_email" ? "Email to vendor: " : "Internal note: "}</span>
              {draft.subject}
            </h3>
            <button
              type="button"
              onClick={async () => flash((await copyText(`Subject: ${draft.subject}\n\n${draft.body}`)) ? "copied" : "copy-failed")}
              className={`${button} bg-control hover:bg-line-strong`}
            >
              {feedback === "copied" ? <CheckIcon /> : <CopyIcon />}
              {feedback === "copied" ? "Copied" : feedback === "copy-failed" ? "Copy blocked" : "Copy Draft"}
            </button>
          </div>
          <div tabIndex={0} role="region" aria-label="Draft message" className="mt-2 max-h-72 min-h-0 flex-1 overflow-y-auto rounded-lg bg-ink px-3 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-[#dfe7f3] lg:max-h-none">
            {draft.body}
          </div>
          <p className="sr-only" role="status">{feedback === "copied" ? "Draft copied" : feedback === "downloaded" ? "CSV downloaded" : ""}</p>
        </>
      )}
    </Card>
  );
}
