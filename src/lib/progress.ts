import type { StatusCategory } from "./project-rules.ts";

/**
 * The share of Tasks that are Done, as a whole percentage, leaving out Canceled
 * ones. Null if there's nothing to count. Rounded down, so 100% means all done.
 */
export function progress(
  counts: Partial<Record<StatusCategory, number>>,
): number | null {
  const { done = 0, active = 0, "not started": notStarted = 0 } = counts;
  const all = done + active + notStarted;
  return all === 0 ? null : Math.floor((done / all) * 100);
}
