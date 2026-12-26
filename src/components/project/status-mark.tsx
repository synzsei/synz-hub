import type { StatusCategory } from "@/lib/project-rules";
import { cn } from "@/lib/utils";

/** What fills the mark, and the part of a bar. */
export const categoryFills: Record<StatusCategory, string> = {
  "not started": "bg-gray",
  active: "bg-primary",
  done: "bg-done",
  canceled: "bg-canceled",
};

/** What's drawn on it, for those who can't tell the colors apart. */
const SIGNS: Partial<Record<StatusCategory, string>> = {
  active: "M4 6h4",
  done: "m3.2 6.3 1.9 1.9 3.7-4.1",
};

/**
 * Shows a Status's category, beside its name. Decoration only: whoever can't
 * see it goes by the name.
 */
export function StatusMark({
  category,
  className,
}: {
  category: StatusCategory;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden
      className={cn(
        "size-3 shrink-0 rounded-xs fill-none stroke-card stroke-[1.8]",
        categoryFills[category],
        className,
      )}
    >
      <path d={SIGNS[category]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
