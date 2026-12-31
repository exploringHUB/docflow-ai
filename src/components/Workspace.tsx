"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { streamAudit } from "@/lib/client";
import { findMarks } from "@/lib/marks";
import { moneyCaught, plainFindings } from "@/lib/plain";
import { DEFAULT_RULES, SAMPLES, type Sample } from "@/lib/samples";
import type { AuditRules, ProcessResult } from "@/lib/types";
import { StepArrowIcon } from "./icons";
import { ImpactStrip } from "./ImpactStrip";
import { MistakesStep } from "./MistakesStep";
import { PickStep } from "./PickStep";
import { RulesDialog } from "./RulesDialog";
import { SpreadsheetStep } from "./SpreadsheetStep";

export type StepState = "idle" | "running" | "done";
const IDLE: StepState[] = ["idle", "idle", "idle", "idle"];

export function Workspace() {
  const [sample, setSample] = useState<Sample | null>(SAMPLES[0]);
  const [text, setText] = useState(SAMPLES[0].text);
  const [editing, setEditing] = useState(false);
  const [rules, setRules] = useState<AuditRules>(DEFAULT_RULES);
  const [steps, setSteps] = useState<StepState[]>(IDLE);
  const [result, setResult] = useState<Partial<ProcessResult>>({});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mistakesRef = useRef<HTMLElement>(null);
  const rulesRef = useRef<HTMLDialogElement>(null);

  useEffect(() => () => controller.current?.abort(), []);

  /** Results always belong to what's on screen, so any change clears them. */
  const reset = () => {
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
    setError(null);
    setResult({});
    setSteps(IDLE);
  };

  const run = async () => {
    reset();
    const mine = new AbortController();
    controller.current = mine;
    setRunning(true);
    if (window.innerWidth < 1024) mistakesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      await streamAudit(text, rules, mine.signal, (event) => {
        if (mine.signal.aborted) return;
        if (event.type === "step") setSteps((s) => s.map((v, i) => (i === event.step ? event.status : v)));
        else if (event.type === "partial") setResult((r) => ({ ...r, ...event.data }));
        else if (event.type === "result") setResult(event.data);
      });
    } catch (e) {
      if (mine.signal.aborted) return;
      setResult({});
      setSteps(IDLE);
      setError(e instanceof TypeError ? "We can't connect right now. Try again in a moment." : (e as Error).message);
    } finally {
      if (controller.current === mine) setRunning(false);
    }
  };

  const { extraction, audit } = result;
  const findings = useMemo(() => (extraction && audit ? plainFindings(extraction, audit, rules) : null), [extraction, audit, rules]);
  const marks = useMemo(() => findMarks(text, extraction, audit), [text, extraction, audit]);
  const status = steps[0] === "running" ? "Reading the invoice" : steps[1] === "running" ? "Looking for mistakes" : steps[2] === "running" ? "Filling in your spreadsheet" : steps[3] === "done" ? `Finished. ${findings?.[0]?.title ?? ""}` : "";

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-5 sm:px-7 lg:py-5 short:gap-3 short:py-3">
      <p className="sr-only" role="status">{status}</p>
      <div className="grid flex-1 gap-3 rounded-2xl border border-line bg-white p-3 sm:p-6 short:p-3 lg:grid-cols-[minmax(0,1fr)_32px_minmax(0,1fr)_32px_minmax(0,1fr)] lg:gap-3">
        <PickStep
          sample={sample}
          text={text}
          editing={editing}
          running={running}
          error={error}
          marks={marks}
          onPick={(s) => {
            reset();
            setSample(s);
            setText(s.text);
            setEditing(false);
          }}
          onEdit={(t) => {
            reset();
            setText(t);
          }}
          onShowText={() => setEditing(true)}
          onPaste={() => {
            reset();
            setSample(null);
            setText("");
            setEditing(true);
          }}
          onRun={() => void run()}
        />
        <div className="grid place-items-center"><StepArrowIcon /></div>
        <MistakesStep innerRef={mistakesRef} read={steps[0]} check={steps[1]} findings={findings} notice={result.notice ?? null} onRules={() => rulesRef.current?.showModal()} />
        <div className="grid place-items-center"><StepArrowIcon /></div>
        <SpreadsheetStep state={steps[2] === "idle" && running ? "running" : steps[2]} result={result} findings={findings} />
      </div>
      <ImpactStrip impact={result.impact} extraction={extraction} caught={extraction && audit ? moneyCaught(extraction, rules) : 0} issues={findings?.filter((f) => f.tone === "bad" || f.tone === "warn").length ?? 0} />
      <RulesDialog
        dialogRef={rulesRef}
        rules={rules}
        onChange={(r) => {
          reset();
          setRules(r);
        }}
      />
    </main>
  );
}
