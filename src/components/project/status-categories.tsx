import { EntranceNumber } from "@/components/entrance";
import { categoryFills, StatusMark } from "@/components/project/status-mark";
import {
  statusCategories,
  statusCategoryNames,
  type TaskCounts,
} from "@/lib/project-rules";
import { cn } from "@/lib/utils";

/** How Tasks are spread over the Status Categories: a bar in parts, and each number. */
export function StatusCategories({ counts }: { counts: TaskCounts }) {
  const some = statusCategories.filter((category) => counts[category] > 0);

  return (
    <div className="flex flex-col gap-3">
      <div
        aria-hidden
        className={cn(
          "entrance-bar flex h-3 gap-0.5 overflow-hidden rounded-full",
          some.length === 0 && "bg-accent",
        )}
      >
        {some.map((category) => (
          <span
            key={category}
            // One Task among many still shows.
            className={cn(
              "min-w-2 basis-0 rounded-xs",
              categoryFills[category],
            )}
            style={{ flexGrow: counts[category] }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-1.5">
        {statusCategories.map((category) => (
          <li key={category} className="flex items-center gap-2">
            <StatusMark category={category} />
            {statusCategoryNames[category]}
            <span className="ml-auto font-semibold">
              <EntranceNumber align="end">{counts[category]}</EntranceNumber>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
