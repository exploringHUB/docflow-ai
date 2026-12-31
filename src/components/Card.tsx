import type { ReactNode } from "react";
import type { StepState } from "./Pipeline";

interface Props {
  title: string;
  /** What will appear here, shown before the first run. */
  hint: string;
  state: StepState;
  ready: boolean;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, hint, state, ready, actions, className = "", children }: Props) {
  return (
    <article
      className={`flex min-h-52 min-w-0 flex-col overflow-hidden rounded-2xl border transition-colors duration-500 lg:min-h-0 ${
        ready ? "border-line bg-raised" : "border-line/70 bg-surface/60"
      } ${className}`}
    >
      <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-2 pb-1">
        <h2 className={`text-[15px] font-semibold tracking-[-0.01em] ${ready ? "" : "text-muted"}`}>{title}</h2>
        {ready && actions}
      </header>
      {ready ? (
        <div className="flex min-h-0 flex-1 animate-settle flex-col px-4 pb-3.5">{children}</div>
      ) : state === "running" ? (
        <div className="space-y-3 px-4 pt-2" aria-hidden="true">
          {["w-2/3", "w-11/12", "w-5/6", "w-1/2"].map((w) => (
            <div key={w} className={`h-3 animate-pulse-soft rounded bg-control ${w}`} />
          ))}
        </div>
      ) : (
        <p className="max-w-[40ch] px-4 text-[13px] leading-relaxed text-muted">{hint}</p>
      )}
    </article>
  );
}
