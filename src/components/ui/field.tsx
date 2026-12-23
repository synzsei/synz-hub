"use client";

import { cn } from "cn";

import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

/** A label, its control and what helps to fill it in. */
function Field({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="field"
      className={cn("flex w-full flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">) {
  return (
    <fieldset
      data-slot="field-set"
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

/** The label of several controls that belong together. */
function FieldLegend({ className, ...props }: React.ComponentProps<"legend">) {
  return (
    <legend
      data-slot="field-legend"
      className={cn("mb-1.5 text-sm font-medium", className)}
      {...props}
    />
  );
}

function FieldLabel({
  className,
  ...props
}: React.ComponentProps<typeof Label>) {
  return (
    <Label
      data-slot="field-label"
      className={cn("w-fit", className)}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="field-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** A line between fields, with a word on it. */
function FieldSeparator({ children, className }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-separator"
      className={cn(
        "flex items-center gap-3 text-sm text-muted-foreground",
        className,
      )}
    >
      <Separator className="flex-1" />
      {children}
      <Separator className="flex-1" />
    </div>
  );
}

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldLegend,
  FieldSeparator,
  FieldSet,
};
