"use client";

import { ArrowClockwiseIcon } from "./icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { streamAudit } from "@/lib/client";
import { findMarks } from "@/lib/marks";
import { DEFAULT_RULES, SAMPLES, type Sample } from "@/lib/samples";
import type { AuditRules, ProcessResult } from "@/lib/types";
import { AuditCard } from "./AuditCard";
import { DocumentInput } from "./DocumentInput";
import { ExportCard } from "./ExportCard";
import { ExtractionCard } from "./ExtractionCard";
import { ImpactCard } from "./ImpactCard";
import { Pipeline, type StepState } from "./Pipeline";
import { RulesPanel } from "./RulesPanel";

const IDLE: StepState[] = ["idle", "idle", "idle", "idle"];

export function Workspace() {
  const [text, setText] = useState(SAMPLES[0].text);
  const [rules, setRules] = useState<AuditRules>(DEFAULT_RULES);
  const [steps, setSteps] = useState<StepState[]>(IDLE);
  const [result, setResult] = useState<Partial<ProcessResult>>({});
  const [ran, setRan] = useState<{ text: string; rules: AuditRules } | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(async (docText: string, docRules: AuditRules) => {
    controller.current?.abort();
    const mine = new AbortController();
    controller.current = mine;
    setError(null);
    setResult({});
    setSteps(IDLE);
    setRan({ text: docText, rules: docRules });
    setRunning(true);
    if (window.innerWidth < 1024) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      await streamAudit(docText, docRules, mine.signal, (event) => {
        if (mine.signal.aborted) return;
        if (event.type === "step") setSteps((s) => s.map((v, i) => (i === event.step ? event.status : v)));
        else if (event.type === "partial") setResult((r) => ({ ...r, ...event.data }));
        else if (event.type === "result") setResult(event.data);
      });
    } catch (e) {
      if (mine.signal.aborted) return;
      setError(e instanceof TypeError ? "Can't reach the server. Check that it's running, then try again." : (e as Error).message);
      setResult({});
      setSteps(IDLE);
    } finally {
      if (controller.current === mine) setRunning(false);
    }
  }, []);

  const pickSample = (s: Sample) => {
    setText(s.text);
    void run(s.text, rules);
  };

  const editText = (value: string) => {
    setText(value);
    setError(null);
  };

  const textMatchesRun = ran?.text === text;
  const stale = Boolean(ran && !running && result.audit && (!textMatchesRun || ran.rules !== rules));
  const marks = useMemo(() => (textMatchesRun ? findMarks(text, result.extraction, result.audit) : []), [text, textMatchesRun, result.extraction, result.audit]);
  const activeSample = SAMPLES.find((s) => s.text === text)?.id;

  return (
    <main className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(400px,31fr)_69fr]">
      <section aria-label="Document" className="flex min-h-0 flex-col gap-3">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Sample Scenarios</legend>
          <div className="grid gap-1.5">
            {SAMPLES.map((s) => {
              const active = s.id === activeSample;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pickSample(s)}
                  className={`flex min-h-11 flex-col justify-center rounded-lg border px-3 py-1.5 text-left transition-colors duration-200 ${
                    active ? "border-accent/60 bg-accent/10" : "border-line bg-surface hover:border-line-strong hover:bg-raised"
                  }`}
                >
                  <span className="text-[13px] leading-snug font-medium">{s.title}</span>
                  <span className="text-xs text-muted">{s.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <DocumentInput value={text} onChange={editText} marks={marks} error={error} />
        <RulesPanel rules={rules} onChange={setRules} />

        <button
          type="button"
          disabled={running || !text.trim()}
          onClick={() => void run(text, rules)}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-ink transition duration-200 hover:bg-[#67cdfa] active:scale-[0.99] disabled:bg-control disabled:text-muted"
        >
          {running ? "Auditing…" : "Run AI Audit"}
        </button>
      </section>

      <section ref={resultsRef} aria-label="Audit results" aria-busy={running} className="flex min-h-0 scroll-mt-4 flex-col gap-3">
        <Pipeline steps={steps} result={result} />

        {(stale || result.notice) && (
          <p role="status" className="flex shrink-0 items-center gap-2 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-[13px] text-[#fde9b3]">
            {stale && <ArrowClockwiseIcon />}
            {stale ? "You've changed the document or rules. Run the audit again to update these results." : result.notice}
          </p>
        )}

        <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] lg:grid-rows-[minmax(0,53fr)_minmax(0,47fr)]">
          <ExtractionCard state={steps[0]} extraction={result.extraction} audit={result.audit} />
          <AuditCard state={steps[1]} audit={result.audit} />
          <ExportCard state={steps[2]} extraction={result.extraction} ledger={result.ledger} draft={result.draft} />
          <ImpactCard state={steps[3]} impact={result.impact} />
        </div>
      </section>
    </main>
  );
}
