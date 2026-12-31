"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { buildCsv, csvFilename, type LedgerFormat } from "@/lib/export";
import { money, shortDate } from "@/lib/format";
import { buildReport, pdfFilename } from "@/lib/pdf";
import type { Finding } from "@/lib/plain";
import type { ProcessResult } from "@/lib/types";
import { DateIcon, DownloadIcon, ToneIcon, TotalIcon, VendorIcon } from "./icons";
import { Dialog, linkButton, primaryButtonHalf, primaryButtonSmall, secondaryButton, StepCard } from "./ui";
import type { StepState } from "./Workspace";

async function copyText(text: string, host: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is blocked on plain http and in some embeds.
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    host.append(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

function Row({ icon, label, value, loading }: { icon: ReactNode; label: string; value?: string; loading: boolean }) {
  return (
    <div className="flex min-h-[62px] short:min-h-[50px] items-center gap-4 border-b border-line px-4 py-2 text-[17px] last:border-0">
      {icon}
      <dt>{label}</dt>
      <dd className="ml-auto min-w-0 text-right leading-snug tabular-nums">
        {value ? <span className="block animate-settle">{value}</span> : <span className={`block h-3 w-24 rounded-full bg-line ${loading ? "animate-pulse-soft" : "opacity-60"}`}><span className="sr-only">Not ready yet</span></span>}
      </dd>
    </div>
  );
}

const STATUS = {
  "Ready to pay": { tone: "good", text: "Ready for Accounting", box: "border-[#b4dfbf] bg-[#eef8f0] text-[#14361f]" },
  "Needs approval": { tone: "warn", text: "Ask a manager before paying", box: "border-[#f3d39a] bg-[#fff8e8] text-[#713f12]" },
  "On hold": { tone: "bad", text: "Don’t pay yet. Ask the vendor.", box: "border-[#f5b5b5] bg-[#fef0f0] text-[#7f1d1d]" },
} as const;

export function SpreadsheetStep({ state, result, findings }: { state: StepState; result: Partial<ProcessResult>; findings: Finding[] | null }) {
  const [format, setFormat] = useState<LedgerFormat>("xero");
  const [feedback, setFeedback] = useState<"downloaded" | "copied" | "blocked" | "pdf" | "pdfFailed" | null>(null);
  const [makingPdf, setMakingPdf] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sheet = useRef<HTMLDialogElement>(null);
  const message = useRef<HTMLDialogElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const { extraction: x, ledger, draft } = result;
  const ready = x && ledger && draft && findings ? { x, ledger, draft, findings } : null;
  const noun = draft?.kind === "approval_note" ? "Note" : "Reply";
  const loading = state === "running";

  const flash = (f: NonNullable<typeof feedback>) => {
    setFeedback(f);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(null), 2200);
  };

  const download = () => {
    if (!ready) return;
    const url = URL.createObjectURL(new Blob([buildCsv(ready.x, ready.ledger, format)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename(ready.ledger, format);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash("downloaded");
  };
  const downloadPdf = async () => {
    if (!ready || makingPdf) return;
    setMakingPdf(true);
    try {
      const doc = await buildReport({ extraction: ready.x, ledger: ready.ledger, draft: ready.draft, findings: ready.findings, status: STATUS[ready.ledger.status] });
      doc.save(pdfFilename(ready.ledger));
      flash("pdf");
    } catch {
      flash("pdfFailed");
    } finally {
      setMakingPdf(false);
    }
  };
  const copy = async (host: HTMLElement) => {
    if (ready) flash((await copyText(`Subject: ${ready.draft.subject}\n\n${ready.draft.body}`, host)) ? "copied" : "blocked");
  };
  const copyLabel = feedback === "copied" ? "Copied" : feedback === "blocked" ? "Couldn’t copy" : `Copy ${noun}`;
  const status = ready && STATUS[ready.ledger.status];

  return (
    <StepCard step={3} title="Clean spreadsheet ready">
      <dl className="rounded-xl border border-line">
        <Row icon={<VendorIcon />} label="Vendor" value={ready ? (ready.x.vendorName ?? "Not found") : undefined} loading={loading} />
        <Row icon={<DateIcon />} label="Date" value={ready ? (ready.x.issueDate ? shortDate(ready.x.issueDate) : "Not found") : undefined} loading={loading} />
        <Row icon={<TotalIcon />} label="Total" value={ready ? (ready.x.total === null ? "Not found" : money(ready.x.total, ready.x.currency)) : undefined} loading={loading} />
      </dl>

      {status ? (
        <p className={`mt-4 flex min-h-[54px] short:min-h-12 animate-settle items-center gap-3 rounded-xl border px-4 text-[17px] ${status.box}`}>
          <ToneIcon tone={status.tone} small />
          {status.text}
        </p>
      ) : (
        <p className="mt-4 flex min-h-[54px] short:min-h-12 items-center rounded-xl border border-line bg-page px-4 text-[17px] text-muted">{loading ? "Filling in your spreadsheet…" : "Nothing here yet"}</p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" disabled={!ready} onClick={download} className={primaryButtonHalf}>
          {feedback === "downloaded" ? "Downloaded" : "Download CSV"} <DownloadIcon />
        </button>
        <button type="button" disabled={!ready || makingPdf} onClick={() => void downloadPdf()} className={primaryButtonHalf}>
          {makingPdf ? "Making PDF…" : feedback === "pdf" ? "Downloaded" : feedback === "pdfFailed" ? "Try again" : "Download PDF"} <DownloadIcon />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" disabled={!ready} onClick={() => message.current?.showModal()} className={secondaryButton}>Read {noun}</button>
        <button type="button" disabled={!ready} onClick={() => void copy(document.body)} className={secondaryButton}>{copyLabel}</button>
      </div>
      <div className="mt-auto pt-4 short:pt-2">
        {ready && <button type="button" onClick={() => sheet.current?.showModal()} className={linkButton}>See full spreadsheet</button>}
      </div>
      <p className="sr-only" role="status">{feedback === "copied" ? `${noun} copied` : feedback === "downloaded" ? "CSV downloaded" : feedback === "pdf" ? "PDF downloaded" : feedback === "pdfFailed" ? "The PDF couldn’t be made. Try again." : ""}</p>

      <Dialog
        dialogRef={message}
        title={noun === "Reply" ? "Your reply to the vendor" : "Your note for the team"}
        footer={<button type="button" onClick={() => message.current && void copy(message.current)} className={primaryButtonSmall}>{copyLabel}</button>}
      >
        {ready && (
          <div className="rounded-xl border border-line bg-page p-4 text-[15px] leading-relaxed">
            <p className="mb-3 font-semibold">{ready.draft.subject}</p>
            <p className="break-words whitespace-pre-wrap text-body">{ready.draft.body}</p>
          </div>
        )}
      </Dialog>

      <Dialog
        dialogRef={sheet}
        title="Your full spreadsheet"
        wide
        footer={<button type="button" onClick={download} className={primaryButtonSmall}>{feedback === "downloaded" ? "Downloaded" : "Download CSV"}</button>}
      >
        {ready && (
          <div className="space-y-5 text-[15px]">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
              {[
                ["Vendor", ready.x.vendorName],
                ["Invoice number", ready.x.invoiceNumber],
                ["Order number", ready.x.poNumber],
                ["Money type", ready.x.currency],
                ["Bill date", ready.x.issueDate && shortDate(ready.x.issueDate)],
                ["Pay by", ready.x.dueDate && shortDate(ready.x.dueDate)],
                ["Suggested account", `${ready.ledger.accountCode} ${ready.ledger.accountName}`],
                ["Status", ready.ledger.status],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0"><dt className="text-[13px] text-muted">{k}</dt><dd className="font-medium break-words">{v ?? "Not found"}</dd></div>
              ))}
            </dl>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Items on this invoice">
              <table className="w-full tabular-nums">
                <thead className="border-b border-line text-left text-[13px] text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-normal">Item</th>
                    {["How many", "Price each", "Amount"].map((h) => <th key={h} scope="col" className="py-2 pl-4 text-right font-normal whitespace-nowrap">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {ready.x.lineItems.map((l, i) => (
                    <tr key={i} className="border-b border-line">
                      <td className="py-2 pr-4">{l.description}</td>
                      <td className="py-2 pl-4 text-right">{l.quantity.toLocaleString("en-US")}</td>
                      <td className="py-2 pl-4 text-right">{money(l.unitPrice, ready.x.currency, { unit: true })}</td>
                      <td className="py-2 pl-4 text-right">{money(l.amount, ready.x.currency)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {([["Before tax", ready.x.subtotal], ["Tax", ready.x.tax], ["Total", ready.x.total]] as const).map(([k, v]) => (
                    <tr key={k} className={k === "Total" ? "font-semibold" : "text-body"}>
                      <th scope="row" colSpan={3} className="pt-2 text-right font-[inherit]">{k}</th>
                      <td className="pt-2 pl-4 text-right">{money(v, ready.x.currency)}</td>
                    </tr>
                  ))}
                </tfoot>
              </table>
            </div>
            <fieldset className="flex flex-wrap items-center gap-3">
              <legend className="sr-only">Accounting app</legend>
              <span aria-hidden="true">Make it for</span>
              {(["xero", "quickbooks"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)} className={`${secondaryButton} px-5 ${format === f ? "border-primary/40! bg-primary-soft! text-primary-dark" : ""}`}>
                  {f === "xero" ? "Xero" : "QuickBooks"}
                </button>
              ))}
            </fieldset>
          </div>
        )}
      </Dialog>
    </StepCard>
  );
}
