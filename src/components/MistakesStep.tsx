import type { RefObject } from "react";
import type { Finding } from "@/lib/plain";
import { SpinnerIcon, ToneIcon } from "./icons";
import { linkButton, StepCard } from "./ui";
import type { StepState } from "./Workspace";

const TONE = {
  bad: "border-[#f5b5b5] bg-[#fef0f0]",
  warn: "border-[#f3d39a] bg-[#fff8e8]",
  good: "border-[#b4dfbf] bg-[#eef8f0]",
  neutral: "border-line bg-page",
};
const TITLE = { bad: "text-[#b91c1c]", warn: "text-[#92400e]", good: "text-[#14361f]", neutral: "text-body" };
const DETAIL = { bad: "text-[#7f1d1d]", warn: "text-[#713f12]", good: "", neutral: "" };

function Working({ label, state }: { label: string; state: StepState }) {
  return (
    <li className={`flex min-h-[68px] items-center gap-4 rounded-xl border border-line px-4 text-[17px] transition-colors duration-300 ${state === "idle" ? "bg-white text-muted" : "bg-page"}`}>
      {state === "done" ? <ToneIcon tone="good" /> : state === "running" ? <span className="text-primary"><SpinnerIcon size={28} /></span> : <span aria-hidden="true" className="size-7 rounded-full border-2 border-line" />}
      {label}
    </li>
  );
}

interface Props {
  innerRef: RefObject<HTMLElement | null>;
  read: StepState;
  check: StepState;
  findings: Finding[] | null;
  notice: string | null;
  onRules: () => void;
}

export function MistakesStep({ innerRef, read, check, findings, notice, onRules }: Props) {
  const working = read !== "idle" && !findings;
  return (
    <StepCard step={2} title="Mistakes caught" innerRef={innerRef}>
      {findings ? (
        <ul className="space-y-3 short:space-y-2" key="findings">
          {findings.map((f, i) => {
            const big = f.tone === "bad" || f.tone === "warn";
            return (
              <li
                key={f.id}
                style={{ animationDelay: `${i * 110}ms` }}
                className={`flex animate-settle items-center gap-4 rounded-xl border px-4 ${big ? "min-h-[100px] short:min-h-20 py-3 short:py-2" : "min-h-14 short:min-h-12 py-2"} ${TONE[f.tone]}`}
              >
                <ToneIcon tone={f.tone} />
                <div className="min-w-0">
                  <p className={`font-medium ${big ? "text-lg leading-snug" : "text-[17px]"} ${TITLE[f.tone]}`}>{f.title}</p>
                  {f.detail && <p className={`mt-0.5 leading-snug ${f.detail.length > 45 ? "text-[15px]" : "text-[17px]"} ${DETAIL[f.tone]}`}>{f.detail}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : working ? (
        <ul className="space-y-3 short:space-y-2" key="working">
          <Working label="Reading the invoice" state={read} />
          <Working label="Looking for mistakes" state={check} />
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-[17px] text-muted text-balance">Mistakes will show up here.</p>
      )}
      {notice && <p className="mt-3 text-sm text-muted">{notice}</p>}
      <div className="mt-auto pt-4 short:pt-2">
        <button type="button" onClick={onRules} className={linkButton}>Change what we check</button>
      </div>
    </StepCard>
  );
}
