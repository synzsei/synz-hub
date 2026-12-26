import { Glide, GlideItem } from "@/components/glide";
import { panel } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A dense list of `Row`s, as a panel of its own. */
export function Rows({
  isOrdered,
  within,
  className,
  ...props
}: React.ComponentProps<"ul"> & {
  /** Whether the order means something, which screen readers then say. */
  isOrdered?: boolean;
  /**
   * What the list is in already, which leaves out its own panel. In a card, its
   * text lines up with the rest.
   */
  within?: "panel" | "card";
}) {
  // They take the same props.
  const List = (isOrdered ? "ol" : "ul") as "ul";

  return (
    <Glide
      render={<List {...props} />}
      className={cn(
        "relative *:px-2.5 *:py-2 empty:hidden",
        !within && panel,
        within === "card" && "-mx-2.5",
        className,
      )}
    />
  );
}

/** One item of `Rows`. A fainter background follows the mouse over them. */
export function Row({
  children,
  ...props
}: React.ComponentPropsWithoutRef<"li">) {
  return <GlideItem render={<li {...props} />}>{children}</GlideItem>;
}

/** Says in place of a list that there's nothing in it. */
export function NoRows({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn(panel, "px-4 py-3 text-muted-foreground")}>
      <p>{children}</p>
    </div>
  );
}
