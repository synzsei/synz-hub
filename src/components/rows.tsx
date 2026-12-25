import { panel } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A dense list, as a panel of its own. Its items react to the pointer. */
export function Rows({
  isOrdered,
  within,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"ul"> & {
  /** Whether the order means something, which screen readers then say. */
  isOrdered?: boolean;
  /**
   * What the list is in already, which leaves out its own panel. In a card, its
   * text lines up with the rest.
   */
  within?: "panel" | "card";
}) {
  const List = isOrdered ? "ol" : "ul";

  return (
    <List
      className={cn(
        "*:rounded-md *:px-2.5 *:py-2 *:hover:bg-muted empty:hidden",
        !within && panel,
        within === "card" && "-mx-2.5",
        className,
      )}
      {...props}
    />
  );
}

/** Says in place of a list that there's nothing in it. */
export function NoRows({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn(panel, "px-4 py-3 text-muted-foreground")}>
      <p>{children}</p>
    </div>
  );
}
