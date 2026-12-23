import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  // Some labels hold a name or an email address, of any length.
  "inline-flex max-w-full shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent bg-clip-padding text-center font-medium wrap-anywhere transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover data-[shown=hover]:bg-primary-hover",
        outline:
          "border-border bg-background hover:bg-muted aria-expanded:bg-accent aria-pressed:bg-accent data-[shown=hover]:bg-muted",
        ghost:
          "hover:bg-muted aria-expanded:bg-accent aria-pressed:bg-accent data-[shown=hover]:bg-muted",
        destructive:
          "border-destructive bg-background text-destructive hover:bg-destructive-muted data-[shown=hover]:bg-destructive-muted",
      },
      size: {
        default: "min-h-control px-3 py-1",
        sm: "min-h-control-sm px-2.5 py-0.5 text-sm",
        "icon-sm": "size-control-sm",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
