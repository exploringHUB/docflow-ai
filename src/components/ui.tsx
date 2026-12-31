"use client";

import { type ReactNode, type RefObject, useId } from "react";

const primaryLook =
  "flex shrink-0 items-center justify-center rounded-xl bg-primary font-medium text-white transition duration-200 hover:bg-primary-dark active:scale-[0.99] disabled:bg-[#e9ecf1] disabled:text-muted disabled:active:scale-100";
export const primaryButton = `${primaryLook} min-h-16 short:min-h-14 w-full gap-3 px-4 text-lg`;
export const primaryButtonHalf = `${primaryLook} min-h-16 short:min-h-14 gap-2 px-2 text-base`;
export const primaryButtonSmall = `${primaryLook} min-h-11 px-6 text-[15px]`;
export const secondaryButton =
  "flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3 text-[15px] font-medium transition-colors hover:border-[#c9ced6] hover:bg-page disabled:text-[#9ca3af] disabled:hover:border-line disabled:hover:bg-white";
export const linkButton = "min-h-8 rounded px-1 text-[15px] text-primary underline-offset-4 transition-colors hover:underline";

export function StepCard({ step, title, children, innerRef }: { step: number; title: string; children: ReactNode; innerRef?: RefObject<HTMLElement | null> }) {
  const id = useId();
  return (
    <section ref={innerRef} aria-labelledby={id} className="flex min-w-0 scroll-mt-4 flex-col rounded-2xl border border-line bg-white p-5 short:p-4">
      <h2 id={id} className="mb-6 short:mb-3 flex items-center gap-3.5 text-xl font-semibold tracking-[-0.01em]">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-xl text-white tabular-nums">{step}</span>
        <span className="sr-only">Step {step}: </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Dialog({ dialogRef, title, children, footer, wide }: { dialogRef: RefObject<HTMLDialogElement | null>; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const id = useId();
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={id}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className={`m-auto max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-line bg-white p-0 text-ink shadow-[0_24px_60px_rgb(11_18_48/0.2)] ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      <div className="flex max-h-[calc(100dvh-34px)] flex-col">
        <h2 id={id} className="shrink-0 px-6 pt-6 pb-4 text-xl font-semibold tracking-[-0.01em]">{title}</h2>
        <div className="min-h-0 overflow-y-auto px-6 pb-2">{children}</div>
        <div className="flex shrink-0 flex-wrap justify-end gap-3 px-6 py-5">
          {footer}
          <button type="button" onClick={() => dialogRef.current?.close()} className={`${secondaryButton} px-6`}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
