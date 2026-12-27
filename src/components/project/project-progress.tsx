import { EntranceNumber } from "@/components/entrance";

/** A Project's Progress, as a bar with its number. The bar glides to a new one. */
export function ProjectProgress({ progress }: { progress: number | null }) {
  if (progress === null) {
    return <span className="text-sm text-muted-foreground">No Tasks yet</span>;
  }
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground">
      <span
        role="progressbar"
        aria-label="Progress"
        aria-valuenow={progress}
        className="h-2 w-24 overflow-hidden rounded-full bg-accent"
      >
        <span
          className="entrance-bar block h-full rounded-full bg-done transition-[width]"
          style={{ width: `${progress}%` }}
        />
      </span>
      <span>
        <EntranceNumber align="end">{progress}</EntranceNumber>% done
      </span>
    </span>
  );
}
