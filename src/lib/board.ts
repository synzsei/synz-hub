/** Where a Task goes: a Status, and the Task Keys it goes between there. */
export type Place = {
  statusId: string;
  /** The Task right above, or null at the top. */
  above: string | null;
  /** The Task right below, or null at the bottom. */
  below: string | null;
};

/**
 * Which position in a Status a place means, given the keys there without the
 * Task that moves. The server and the browser both use this. Someone else may
 * have moved a neighbour meanwhile: then the other one decides, or else it's
 * the bottom.
 */
export function positionOf(
  keys: string[],
  { above, below }: Omit<Place, "statusId">,
): number {
  const after = above === null ? -1 : keys.indexOf(above);
  if (after >= 0) return after + 1;
  const before = below === null ? -1 : keys.indexOf(below);
  return before >= 0 ? before : keys.length;
}

/** The same Tasks in Board Order, with one of them in another place. */
export function moveTo<Task extends { key: string; statusId: string }>(
  tasks: Task[],
  key: string,
  place: Place,
): Task[] {
  const moved = tasks.find((task) => task.key === key);
  if (!moved) return tasks;
  const others = tasks.filter((task) => task !== moved);
  const inStatus = others.filter(({ statusId }) => statusId === place.statusId);
  const next =
    inStatus[
      positionOf(
        inStatus.map(({ key }) => key),
        place,
      )
    ];
  return others.toSpliced(next ? others.indexOf(next) : others.length, 0, {
    ...moved,
    statusId: place.statusId,
  });
}

/** Below everything else in a Status, also what's filtered out. */
export const atBottom = (statusId: string): Place => ({
  statusId,
  above: null,
  below: null,
});

/** The place that's `position` Tasks from the top of a Status. */
export function placeAt(
  tasks: { key: string; statusId: string }[],
  key: string,
  statusId: string,
  position: number,
): Place {
  const keys = tasks
    .filter((task) => task.statusId === statusId && task.key !== key)
    .map(({ key }) => key);
  const at = Math.max(0, Math.min(position, keys.length));
  return { statusId, above: keys[at - 1] ?? null, below: keys[at] ?? null };
}
