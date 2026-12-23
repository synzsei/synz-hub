import { cn } from "@/lib/utils";

/** A list with a quiet line between its items, from side to side. */
export function Rows({
  isOrdered,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"ul"> & {
  /** Whether the order means something, which screen readers then say. */
  isOrdered?: boolean;
}) {
  const List = isOrdered ? "ol" : "ul";

  return (
    <List
      className={cn(
        "-mx-(--gutter) divide-y border-y *:px-(--gutter) *:py-2 *:hover:bg-muted empty:hidden",
        className,
      )}
      {...props}
    />
  );
}
