import type { Audit, Verdict } from "@/lib/types";
import { Card } from "./Card";
import { StatusIcon } from "./icons";
import type { StepState } from "./Pipeline";

const VERDICT: Record<Verdict, { label: string; badge: string; card: string }> = {
  approved: { label: "Approved", badge: "bg-good text-[#032417]", card: "border-good/40!" },
  review: { label: "Review Needed", badge: "bg-warn text-[#2b1d00]", card: "border-warn/40!" },
  anomaly: { label: "Anomaly Flagged", badge: "bg-bad text-[#2f0610]", card: "border-bad/50!" },
};

export function AuditCard({ state, audit }: { state: StepState; audit?: Audit }) {
  const v = audit && VERDICT[audit.verdict];
  return (
    <Card
      title="Anomaly & Risk Audit"
      hint="Prices, duplicates, math, approval limit and PO, each checked against your rules."
      state={state}
      ready={Boolean(audit)}
      className={v ? v.card : ""}
      actions={v && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.badge}`}>{v.label}</span>}
    >
      {audit && (
        <>
          <p className="shrink-0 pb-2 text-[13px] text-muted">{audit.headline}</p>
          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto" tabIndex={0} aria-label="Checks">
            {audit.checks.map((c) => {
              const issue = c.status === "fail" || c.status === "warn";
              return (
                <li key={c.id} className="flex gap-2.5">
                  <StatusIcon status={c.status} />
                  <div className="min-w-0 text-[13px] leading-snug">
                    <p className={issue ? "font-semibold" : "font-medium"}>{c.title}</p>
                    <p className="text-xs leading-snug text-muted">{c.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}
