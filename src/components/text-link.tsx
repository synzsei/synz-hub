import Link from "next/link";

import { cn } from "@/lib/utils";

/** A link among text, or by itself on a page. */
export function TextLink({
  className,
  ...props
}: React.ComponentProps<typeof Link>) {
  return <Link className={cn(textLink, className)} {...props} />;
}

export const textLink = "underline underline-offset-2 hover:decoration-2";
