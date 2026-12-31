import { connection } from "next/server";
import { SendIcon } from "@/components/icons";
import { Workspace } from "@/components/Workspace";
import { getModel, isLive } from "@/lib/claude";

export default async function Page() {
  // Read the API key setting per request, so the badge is right without a rebuild.
  await connection();
  const live = isLive();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-4 sm:px-7 short:py-2">
        <h1 className="flex items-center gap-4 text-2xl font-semibold tracking-[-0.02em] sm:gap-5 sm:text-[34px]">
          <svg viewBox="0 0 48 54" className="h-10 w-9 sm:h-[54px] sm:w-12 short:h-11 short:w-10" aria-hidden="true">
            <path d="M7 0h27l14 14v33a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z" className="fill-primary" />
            <path d="M14 13h14l7 7v19a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3z" fill="#fff" />
            <path d="M17 27h8M17 33h12" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
          </svg>
          DocFlow AI
        </h1>
        <div className="flex items-center gap-2 sm:gap-4">
          <p
            className="flex h-11 items-center rounded-full border border-line bg-[#f5f5f7] px-4 text-sm text-muted sm:h-14 sm:px-7 short:h-11 sm:text-lg"
            title={live ? `Invoices are read by ${getModel()}` : "No AI key is set, so a built-in reader is used. Nothing leaves this app."}
          >
            {live ? "Live AI" : "Demo Mode"}
          </p>
          <a
            href="https://www.linkedin.com/in/andrew-yao-ai/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary-soft sm:h-14 sm:gap-4 sm:px-7 short:h-11 sm:text-lg"
          >
            DM Andrew
            <SendIcon />
          </a>
        </div>
      </header>
      <Workspace />
    </div>
  );
}
