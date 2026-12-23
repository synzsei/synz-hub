import { cn } from "@/lib/utils";

/** A page's name on a line of its own, with what can be done there beside it. */
export function PageHeading({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="-mx-(--gutter) flex min-h-12 items-center gap-3 border-b px-(--gutter) py-2">
      <h1 className="min-w-0 flex-1 text-lg font-semibold">{children}</h1>
      {actions}
    </div>
  );
}

/** The name of one part of a page. */
export function SectionHeading({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn("text-base font-semibold not-first:mt-2", className)}
      {...props}
    />
  );
}
