import "server-only";
import { auditInvoice } from "./audit";
import { draftWithClaude, explainFailure, extractWithClaude, getModel, isLive } from "./claude";
import { buildDraft } from "./draft";
import { buildLedgerRow } from "./export";
import { estimateImpact } from "./impact";
import { isReadable, parseInvoice } from "./parser";
import type { AuditRules, Extraction, Mode, PipelineEvent } from "./types";

/** Minimum time each step stays on screen when streaming, so people can follow it. */
const PACE_MS = [1300, 1100, 900, 500];

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (ms <= 0 || signal?.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

export async function* runPipeline(
  text: string,
  rules: AuditRules,
  { paced, signal }: { paced: boolean; signal?: AbortSignal },
): AsyncGenerator<PipelineEvent> {
  let mode: Mode = isLive() ? "live" : "demo";
  let notice: string | null = null;
  const hold = (step: number, startedAt: number) => (paced ? wait(PACE_MS[step] - (Date.now() - startedAt), signal) : Promise.resolve());

  // 1. Read the document
  yield { type: "step", step: 0, status: "running" };
  let t = Date.now();
  let extraction: Extraction;
  if (mode === "live") {
    try {
      extraction = await extractWithClaude(text, signal);
    } catch (error) {
      if (signal?.aborted) return;
      console.error("[docflow] extraction failed:", error);
      mode = "demo";
      notice = `Claude wasn't used because ${explainFailure(error)}. This run used the built-in parser.`;
      extraction = parseInvoice(text);
    }
  } else extraction = parseInvoice(text);
  await hold(0, t);
  if (signal?.aborted) return;

  if (!isReadable(extraction)) {
    yield { type: "error", message: "No amounts found in that text. Paste an invoice or receipt that shows a total or priced lines." };
    return;
  }
  yield { type: "partial", data: { extraction } };
  yield { type: "step", step: 0, status: "done" };

  // 2. Check it against the rules
  yield { type: "step", step: 1, status: "running" };
  t = Date.now();
  const audit = auditInvoice(extraction, rules);
  await hold(1, t);
  yield { type: "partial", data: { audit } };
  yield { type: "step", step: 1, status: "done" };

  // 3. Ledger row and draft
  yield { type: "step", step: 2, status: "running" };
  t = Date.now();
  const ledger = buildLedgerRow(extraction, audit);
  let draft = buildDraft(extraction, audit, rules);
  if (mode === "live") {
    try {
      draft = await draftWithClaude(draft, extraction, audit, signal);
    } catch (error) {
      if (signal?.aborted) return;
      console.error("[docflow] draft failed:", error);
      notice = `Claude read the document, but the draft is a template because ${explainFailure(error)}.`;
    }
  }
  await hold(2, t);
  yield { type: "partial", data: { ledger, draft } };
  yield { type: "step", step: 2, status: "done" };

  // 4. Time saved
  yield { type: "step", step: 3, status: "running" };
  t = Date.now();
  const impact = estimateImpact(extraction, audit);
  await hold(3, t);
  if (signal?.aborted) return;
  yield { type: "partial", data: { impact } };
  yield { type: "step", step: 3, status: "done" };

  yield { type: "result", data: { mode, model: mode === "live" ? getModel() : null, notice, extraction, audit, ledger, draft, impact } };
}
