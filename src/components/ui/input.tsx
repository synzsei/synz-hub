import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";

/** The look that fields, text areas, selects and menus in a form share. */
export const control =
  "w-full min-w-0 rounded-md border border-input bg-card px-2.5 py-1 text-lg transition-colors placeholder:text-muted-foreground hover:border-foreground disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 aria-invalid:border-destructive data-[shown=hover]:border-foreground md:text-base";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(control, "min-h-control", className)}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(control, "field-sizing-content min-h-20 py-1.5", className)}
      {...props}
    />
  );
}

/** The browser's own list, which works well on phones. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="select"
      className={cn(control, "min-h-control px-1.5", className)}
      {...props}
    />
  );
}

export { Input, Textarea, Select };
