import { type Priority, priorityNames } from "@/lib/task-rules";

const BARS = { low: 1, medium: 2, high: 3 };

/** A Priority as rising bars. Only Urgent is loud, and says so. */
export function PriorityLabel({
  priority,
  isIcon,
}: {
  priority: Exclude<Priority, "none">;
  /** Leaves the word to screen readers, where there's little room. */
  isIcon?: boolean;
}) {
  const name = priorityNames[priority];
  if (priority === "urgent") {
    return (
      <span
        title={isIcon ? name : undefined}
        className="inline-flex items-center gap-1 font-semibold text-destructive"
      >
        <svg viewBox="0 0 14 14" aria-hidden className="size-3.5 fill-current">
          <rect width="14" height="14" rx="3" />
          <path
            d="M7 3v5M7 10.2v.8"
            strokeWidth="1.8"
            className="stroke-card"
          />
        </svg>
        <span className={isIcon ? "sr-only" : undefined}>{name}</span>
      </span>
    );
  }
  return (
    <span title={name} className="inline-flex items-center">
      <svg viewBox="0 0 14 14" aria-hidden className="size-3.5 fill-current">
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={i * 5}
            y={9 - i * 4}
            width="3.4"
            height={5 + i * 4}
            rx="1"
            opacity={i < BARS[priority] ? 1 : 0.28}
          />
        ))}
      </svg>
      <span className="sr-only">{name}</span>
    </span>
  );
}
