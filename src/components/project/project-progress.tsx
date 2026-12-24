/** A Project's Progress, as a bar with its number. */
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
        className="h-1.5 w-20 overflow-hidden rounded-full bg-accent"
      >
        <span
          className="block h-full bg-primary"
          style={{ width: `${progress}%` }}
        />
      </span>
      {progress}% done
    </span>
  );
}
