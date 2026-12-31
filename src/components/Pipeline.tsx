import { plural } from "@/lib/format";
import type { ProcessResult } from "@/lib/types";
import { CheckIcon } from "./icons";

export type StepState = "idle" | "running" | "done";

const STEPS = [
  { name: "Extract", idle: "Read the document", running: "Reading fields and lines…" },
  { name: "Audit", idle: "Check your rules", running: "Checking against your rules…" },
  { name: "Export and draft", idle: "Prepare the entry", running: "Writing entry and message…" },
  { name: "Impact", idle: "Estimate time saved", running: "Estimating time saved…" },
];

function outcome(i: number, r: Partial<ProcessResult>) {
  if (i === 0 && r.extraction) return `${plural(r.extraction.lineItems.length, "line item")} read`;
  if (i === 1 && r.audit) {
    const n = r.audit.checks.filter((c) => c.status === "fail" || c.status === "warn").length;
    return n ? `${plural(n, "issue")} found` : "No issues found";
  }
  if (i === 2 && r.draft) return r.draft.kind === "vendor_email" ? "Vendor email ready" : "Approval note ready";
  if (i === 3 && r.impact) return `About ${r.impact.minutesSaved} min saved`;
  return "Done";
}

export function Pipeline({ steps, result }: { steps: StepState[]; result: Partial<ProcessResult> }) {
  const active = steps.findIndex((s) => s === "running");
  const status = active >= 0 ? STEPS[active].running : steps.every((s) => s === "done") ? `Audit finished. ${result.audit?.headline ?? ""}` : "";

  return (
    <div className="shrink-0">
      <p className="sr-only" role="status">{status}</p>
      <ol className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
        {STEPS.map((step, i) => {
          const state = steps[i];
          return (
            <li key={step.name} aria-current={state === "running" ? "step" : undefined}>
              <div className="h-1 overflow-hidden rounded-full bg-control">
                <div
                  className={`h-full origin-left rounded-full bg-accent transition-transform ease-out ${
                    state === "done" ? "scale-x-100 duration-300" : state === "running" ? "scale-x-[0.85] duration-[1400ms]" : "scale-x-0 duration-0"
                  }`}
                />
              </div>
              <div className="mt-2.5 flex items-start gap-2.5">
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-300 ${
                    state === "done" ? "bg-accent text-ink" : state === "running" ? "bg-accent/15 text-accent ring-1 ring-accent" : "bg-control text-muted"
                  }`}
                >
                  {state === "done" ? <CheckIcon /> : i + 1}
                </span>
                <div className="min-w-0">
                  <p className={`text-[13px] leading-6 font-medium transition-colors ${state === "idle" ? "text-muted" : "text-white"}`}>{step.name}</p>
                  <p className="text-xs text-muted">{state === "done" ? outcome(i, result) : state === "running" ? step.running : step.idle}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
