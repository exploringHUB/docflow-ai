import { isLive } from "@/lib/claude";
import { runPipeline } from "@/lib/pipeline";
import { requestSchema } from "@/lib/schema";

export const maxDuration = 120;

/**
 * POST { text, rules }
 *
 * Returns one JSON result by default. Send `Accept: application/x-ndjson` to
 * receive each pipeline step as its own line, which is what the interface does.
 */

// Best-effort limit per server instance, so a public link can't drain an API key.
const WINDOW_MS = 60_000;
const MAX_LIVE_RUNS = 10;
const recent = new Map<string, number[]>();

function overLimit(request: Request) {
  if (!isLive()) return false;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (recent.size > 5000) recent.clear();
  const runs = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (runs.length >= MAX_LIVE_RUNS) return true;
  recent.set(ip, [...runs, now]);
  return false;
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "The request body must be JSON.");
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, issue.path[0] === "text" ? issue.message : `Check your rules: ${issue.path.slice(1).join(" ")} isn't valid.`);
  }
  if (overLimit(request)) return fail(429, "Too many audits in the last minute. Wait a moment and run it again.");

  const { text, rules } = parsed.data;

  if (!request.headers.get("accept")?.includes("application/x-ndjson")) {
    for await (const event of runPipeline(text, rules, { paced: false, signal: request.signal })) {
      if (event.type === "result") return Response.json(event.data);
      if (event.type === "error") return fail(422, event.message);
    }
    return fail(500, "The audit stopped before it finished.");
  }

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (value: unknown) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      };
      try {
        for await (const event of runPipeline(text, rules, { paced: true, signal: abort.signal })) send(event);
      } catch (error) {
        console.error("[docflow] pipeline failed:", error);
        send({ type: "error", message: "The audit stopped before it finished. Run it again." });
      }
      if (!abort.signal.aborted) controller.close();
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
