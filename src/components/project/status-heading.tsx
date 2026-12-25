import { StatusMark } from "@/components/project/status-mark";
import type { Status } from "@/server/data/projects";

/** Names a Status above its Tasks, with how many there are. */
export function StatusHeading({
  id,
  status: { name, category },
  count,
}: {
  id: string;
  status: Status;
  count: number;
}) {
  return (
    <h2 id={id} className="flex items-baseline gap-2 px-2 py-1.5 text-sm">
      <StatusMark category={category} className="self-center" />
      <span className="min-w-0">
        <span className="font-semibold">{name}</span>{" "}
        <span className="text-muted-foreground">{count}</span>
      </span>
    </h2>
  );
}
