import { Check, ChevronDown, Copy, Download, Minus, Plus, RotateCw, TriangleAlert, X } from "lucide-react";
import type { CheckStatus } from "@/lib/types";

const base = { size: 14, strokeWidth: 2.25, "aria-hidden": true } as const;

export const ArrowClockwiseIcon = () => <RotateCw {...base} className="shrink-0" />;
export const CheckIcon = () => <Check {...base} strokeWidth={3} />;
export const ChevronIcon = ({ className }: { className?: string }) => <ChevronDown {...base} size={16} className={className} />;
export const CopyIcon = () => <Copy {...base} />;
export const DownloadIcon = () => <Download {...base} />;
export const PlusIcon = () => <Plus {...base} />;
export const RemoveIcon = () => <X {...base} />;

const STATUS = {
  pass: { Icon: Check, label: "Passed", className: "bg-good/15 text-good" },
  warn: { Icon: TriangleAlert, label: "Warning", className: "bg-warn/15 text-warn" },
  fail: { Icon: X, label: "Failed", className: "bg-bad/20 text-bad" },
  skipped: { Icon: Minus, label: "Not checked", className: "bg-control text-muted" },
} as const;

export function StatusIcon({ status }: { status: CheckStatus }) {
  const { Icon, label, className } = STATUS[status];
  return (
    <span role="img" aria-label={label} className={`mt-px grid size-5 shrink-0 place-items-center rounded-full ${className}`}>
      <Icon size={12} strokeWidth={2.75} aria-hidden="true" />
    </span>
  );
}
