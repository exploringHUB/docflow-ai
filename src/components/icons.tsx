import { ArrowRight, Boxes, Building2, Calendar, Check, CircleCheck, Clock, DollarSign, Download, LoaderCircle, Minus, Send, ShieldCheck, TriangleAlert } from "lucide-react";
import type { Finding } from "@/lib/plain";

const hidden = { "aria-hidden": true } as const;

export const ArrowIcon = () => <ArrowRight {...hidden} size={20} strokeWidth={2.25} />;
export const StepArrowIcon = () => <ArrowRight {...hidden} size={32} strokeWidth={1.75} className="rotate-90 text-[#a3aab5] lg:rotate-0" />;
export const BoxesIcon = () => <Boxes {...hidden} size={34} strokeWidth={1.75} className="shrink-0 text-primary" />;
export const DownloadIcon = () => <Download {...hidden} size={20} strokeWidth={2} className="hidden shrink-0 sm:block lg:hidden xl:block" />;
export const SendIcon = () => <Send {...hidden} strokeWidth={1.75} className="size-5 text-primary sm:size-7" />;
export const SpinnerIcon = ({ size = 22 }: { size?: number }) => <LoaderCircle {...hidden} size={size} className="shrink-0 animate-spin" />;
export const VendorIcon = () => <Building2 {...hidden} size={26} strokeWidth={1.5} className="text-muted" />;
export const DateIcon = () => <Calendar {...hidden} size={26} strokeWidth={1.5} className="text-muted" />;
export const TotalIcon = () => <DollarSign {...hidden} size={26} strokeWidth={1.5} className="text-muted" />;
export const ShieldIcon = () => <ShieldCheck {...hidden} size={36} strokeWidth={1.75} className="shrink-0 fill-primary text-white" />;
export const ClockIcon = () => <Clock {...hidden} size={36} strokeWidth={1.75} className="shrink-0 text-primary" />;
export const DoneIcon = () => <CircleCheck {...hidden} size={36} strokeWidth={1.75} className="shrink-0 text-primary" />;

export function ToneIcon({ tone, small }: { tone: Finding["tone"]; small?: boolean }) {
  if (tone === "bad" || tone === "warn") {
    return <TriangleAlert {...hidden} size={small ? 26 : 38} strokeWidth={1.75} className={`shrink-0 text-white ${tone === "bad" ? "fill-[#dc2626]" : "fill-[#d97706]"}`} />;
  }
  const Icon = tone === "good" ? Check : Minus;
  return (
    <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full text-white ${tone === "good" ? "bg-[#2f9e44]" : "bg-[#9ca3af]"}`}>
      <Icon size={17} strokeWidth={3} />
    </span>
  );
}
