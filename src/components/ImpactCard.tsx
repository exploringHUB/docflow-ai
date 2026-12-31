"use client";

import { useState } from "react";
import { hoursPerMonth } from "@/lib/impact";
import type { Impact } from "@/lib/types";
import { Card } from "./Card";
import type { StepState } from "./Pipeline";

const MIN = 10;
const MAX = 1000;

export function ImpactCard({ state, impact }: { state: StepState; impact?: Impact }) {
  const [volume, setVolume] = useState(150);

  return (
    <Card title="Estimated Impact" hint="Minutes saved on this document, and what that adds up to at your monthly volume." state={state} ready={Boolean(impact)}>
      {impact && (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-3">
          <div>
            <p className="text-[13px] text-muted">
              About <strong className="font-semibold text-white">{impact.minutesSaved} minutes</strong> saved on this document
            </p>
            <dl className="mt-2.5 space-y-2 text-xs">
              {[
                { label: "By hand", minutes: impact.manualMinutes, bar: "bg-line-strong" },
                { label: "With DocFlow", minutes: impact.assistedMinutes, bar: "bg-accent" },
              ].map((r) => (
                <div key={r.label} className="grid grid-cols-[80px_1fr_44px] items-center gap-2">
                  <dt className="text-muted">{r.label}</dt>
                  <dd className="h-2" aria-hidden="true">
                    <div className={`h-full rounded-full ${r.bar}`} style={{ width: `${(r.minutes / impact.manualMinutes) * 100}%` }} />
                  </dd>
                  <dd className="text-right tabular-nums">{r.minutes} min</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <label htmlFor="volume" className="flex items-baseline justify-between gap-3 text-[13px]">
              Invoices &amp; bills processed per month
              <output htmlFor="volume" className="font-semibold tabular-nums">{volume.toLocaleString("en-US")}</output>
            </label>
            <input
              id="volume"
              type="range"
              min={MIN}
              max={MAX}
              step={10}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="slider mt-1"
              style={{ "--fill": `${((volume - MIN) / (MAX - MIN)) * 100}%` } as React.CSSProperties}
            />
          </div>

          <div className="flex items-end justify-between gap-4">
            <p className="flex items-baseline gap-2">
              <span className="text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{hoursPerMonth(impact.minutesSaved, volume)}</span>
              <span className="text-[13px] leading-tight">hours saved<br />per month</span>
            </p>
            <p className="max-w-[24ch] text-right text-xs leading-snug text-muted">Estimate based on typical handling times, not measured results.</p>
          </div>
        </div>
      )}
    </Card>
  );
}
