import type { AuditRules, PipelineEvent } from "./types";

export async function streamAudit(text: string, rules: AuditRules, signal: AbortSignal, onEvent: (e: PipelineEvent) => void) {
  const res = await fetch("/api/process-invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({ text, rules }),
    signal,
  });
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "The audit couldn't start. Run it again.");
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line) as PipelineEvent;
      if (event.type === "error") throw new Error(event.message);
      if (event.type === "result") finished = true;
      onEvent(event);
    }
  }
  if (!finished && !signal.aborted) throw new Error("The connection dropped before the audit finished. Run it again.");
}
