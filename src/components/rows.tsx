import { cn } from "@/lib/utils";

/** A list with a quiet line between its items, from side to side. */
export function Rows({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "-mx-(--gutter) divide-y border-y *:px-(--gutter) *:py-2 *:hover:bg-muted empty:hidden",
        className,
      )}
      {...props}
    />
  );
}
