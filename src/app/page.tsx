import { connection } from "next/server";
import { Workspace } from "@/components/Workspace";
import { getModel, isLive } from "@/lib/claude";

export default async function Page() {
  // Read the API key setting per request, so the badge is right without a rebuild.
  await connection();
  const live = isLive();

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1600px] flex-col px-4 sm:px-6 lg:h-dvh lg:min-h-[820px]">
      <header className="flex min-h-15 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
        <svg viewBox="0 0 20 24" className="h-6 w-5 shrink-0" aria-hidden="true">
          <path d="M1 1h12l6 6v16H1z" fill="#fff" />
          <path d="M13 1l6 6h-6z" fill="#A5B2C8" />
          <path d="M5 15l3.4 3.4L14.5 11" fill="none" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h1 className="flex flex-wrap items-baseline gap-x-3 text-[17px] font-semibold tracking-[-0.01em]">
          DocFlow AI
          <span className="text-sm font-normal tracking-normal text-muted">Invoice &amp; Expense-to-Accounting Autopilot</span>
        </h1>
        <p
          className="ml-auto flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted"
          title={live ? `Documents are read by ${getModel()}` : "No API key is set, so a built-in parser reads the documents. Nothing leaves this app."}
        >
          <span className={`size-1.5 rounded-full ${live ? "bg-good" : "bg-accent"}`} aria-hidden="true" />
          {live ? "Live AI" : "Demo Mode"}
        </p>
      </header>

      <Workspace />

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
        <p className="text-xs text-muted">Portfolio demo. Sample documents and companies are fictional, and savings are estimates.</p>
        <a
          href="https://www.linkedin.com/in/andrew-yao-ai/"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-[#dbe7f5] active:bg-[#c5d6ea]"
        >
          DM Andrew Yao on LinkedIn
        </a>
      </footer>
    </div>
  );
}
