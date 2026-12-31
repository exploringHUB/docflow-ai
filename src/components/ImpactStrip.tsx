"use client";

import { type ReactNode, useRef, useState } from "react";
import { money } from "@/lib/format";
import { hoursPerMonth } from "@/lib/impact";
import type { Extraction, Impact } from "@/lib/types";
import { ClockIcon, DoneIcon, ShieldIcon } from "./icons";
import { Dialog, linkButton } from "./ui";

const MIN = 10;
const MAX = 1000;

function Stat({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <li className="flex items-center gap-4 text-lg text-body tabular-nums">{icon}<span>{children}</span></li>;
}
const Dot = () => <li aria-hidden="true" className="hidden size-1.5 rounded-full bg-[#6b7280] lg:block" />;

export function ImpactStrip({ impact, extraction, caught, issues }: { impact?: Impact; extraction?: Extraction; caught: number; issues: number }) {
  const [volume, setVolume] = useState(150);
  const dialog = useRef<HTMLDialogElement>(null);
  const hours = impact ? hoursPerMonth(impact.minutesSaved, volume) : 0;

  return (
    <footer className="shrink-0">
      <ul aria-label="Results" className="flex flex-col gap-4 rounded-2xl border border-line bg-white/60 px-6 py-5 lg:h-[88px] short:h-16 lg:flex-row lg:items-center lg:justify-evenly lg:py-0">
        <Stat icon={<ShieldIcon />}>
          {impact && caught > 0 ? `${money(caught, extraction?.currency ?? null, { trim: true })} mistake caught` : `${impact ? issues : 0} ${impact && issues === 1 ? "mistake" : "mistakes"} caught`}
        </Stat>
        <Dot />
        <Stat icon={<ClockIcon />}>{impact ? `About ${impact.minutesSaved} min saved per invoice` : "0 min saved so far"}</Stat>
        <Dot />
        <Stat icon={<DoneIcon />}>{impact ? `About ${hours} hours saved a month` : "0 hours saved a month"}</Stat>
      </ul>
      <p className="mt-2 short:mt-1 flex flex-wrap items-center justify-center gap-x-2 text-center text-sm text-muted">
        Example invoices are made up. Time saved is an estimate.
        <button type="button" onClick={() => dialog.current?.showModal()} className={`${linkButton} text-sm`}>Change the estimate</button>
      </p>

      <Dialog dialogRef={dialog} title="How much time could you save?">
        <div className="space-y-5 text-[15px]">
          <div>
            <label htmlFor="volume" className="flex items-baseline justify-between gap-3">
              Bills you get each month
              <output htmlFor="volume" className="text-xl font-semibold tabular-nums">{volume.toLocaleString("en-US")}</output>
            </label>
            <input id="volume" type="range" min={MIN} max={MAX} step={10} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="slider mt-1" style={{ "--fill": `${((volume - MIN) / (MAX - MIN)) * 100}%` } as React.CSSProperties} />
          </div>
          {impact ? (
            <p className="rounded-xl border border-line bg-page p-4 leading-relaxed">
              By hand, this bill takes about {impact.manualMinutes} minutes. With DocFlow it takes about {impact.assistedMinutes}. That saves <strong className="font-semibold">about {hours} hours a month</strong>.
            </p>
          ) : (
            <p className="rounded-xl border border-line bg-page p-4">Check an invoice first to see your time saved.</p>
          )}
          <p className="text-sm text-muted">This is our best guess from typical handling times. It isn’t a measured result.</p>
        </div>
      </Dialog>
    </footer>
  );
}
