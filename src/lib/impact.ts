import type { Audit, Extraction, Impact } from "./types";

/** Assumptions behind "Estimated Impact". Edit these to match your own process. */
export const IMPACT_ASSUMPTIONS = {
  openAndKeyHeader: 3,
  perLineItem: 0.75,
  manualChecks: 4,
  postAndWriteUp: 3,
  reviewWhenClean: 1,
  reviewWhenFlagged: 3,
};

export function estimateImpact(x: Extraction, audit: Audit): Impact {
  const a = IMPACT_ASSUMPTIONS;
  const manualMinutes = Math.round(a.openAndKeyHeader + a.perLineItem * Math.min(x.lineItems.length, 20) + a.manualChecks + a.postAndWriteUp);
  const assistedMinutes = audit.verdict === "approved" ? a.reviewWhenClean : a.reviewWhenFlagged;
  return { manualMinutes, assistedMinutes, minutesSaved: manualMinutes - assistedMinutes };
}

export const hoursPerMonth = (minutesSaved: number, volume: number) => Math.round((minutesSaved * volume) / 60);
