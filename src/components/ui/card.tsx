import * as React from "react";
import { cn } from "cn";

/** A roomy card, for reading and forms. */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col gap-4 rounded-2xl border bg-linear-155 from-card-lit to-card to-55% pt-5 not-has-data-[slot=card-footer]:pb-5",
        className,
      )}
      {...props}
    />
  );
}

/** The look of a dense panel, for lists and the board's columns. */
const panel = "rounded-xl border bg-card p-1.5";

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1 px-5", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-5", className)}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "rounded-b-2xl border-t bg-muted px-5 py-3 text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Card, CardHeader, CardFooter, CardDescription, CardContent, panel };
