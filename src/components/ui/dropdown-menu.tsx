"use client";

import * as React from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

import { Glide, GlideItem } from "@/components/glide";
import { Growing } from "@/components/ui/growing";
import { type Opener, openerOf } from "@/lib/opener";

const item =
  "flex min-h-control-sm cursor-default items-center gap-1.5 px-2.5 py-1 select-none focus-visible:-outline-offset-2 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";
/** An item that can be chosen, with room for its check mark. */
const choice = cn(item, "pr-8");
const mark = "pointer-events-none absolute right-2";

/** Draws an item as one that the background of its menu glides to. */
const gliding = (render?: React.ReactElement) =>
  function draw(
    props: React.ComponentProps<"div">,
    { highlighted }: { highlighted: boolean },
  ) {
    return <GlideItem isPointed={highlighted} render={render} {...props} />;
  };

const OpenerContext = React.createContext<Opener | undefined>(undefined);

function DropdownMenu<Payload>({
  onOpenChange,
  ...props
}: MenuPrimitive.Root.Props<Payload>) {
  const [opener, setOpener] = React.useState<Opener>();

  return (
    <OpenerContext value={opener}>
      <MenuPrimitive.Root
        data-slot="dropdown-menu"
        onOpenChange={(isOpen, details) => {
          if (isOpen) setOpener(openerOf(details.trigger));
          onOpenChange?.(isOpen, details);
        }}
        {...props}
      />
    </OpenerContext>
  );
}

function DropdownMenuTrigger<Payload>(
  props: MenuPrimitive.Trigger.Props<Payload>,
) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

function DropdownMenuContent({
  align = "start",
  className,
  children,
  ...props
}: MenuPrimitive.Popup.Props & Pick<MenuPrimitive.Positioner.Props, "align">) {
  const opener = React.useContext(OpenerContext);

  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        // Not the button itself, because that may be gone by the time it closes.
        anchor={opener}
        align={align}
        sideOffset={4}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          render={(props, { open }) => (
            <Growing isOpen={open} opener={opener} {...props} />
          )}
          className={cn(
            "max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width)",
            className,
          )}
          {...props}
        >
          <Glide className="p-1.5">{children}</Glide>
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

function DropdownMenuItem({
  className,
  render,
  ...props
}: Omit<MenuPrimitive.Item.Props, "render"> & {
  render?: React.ReactElement;
}) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      render={gliding(render)}
      className={cn(item, className)}
      {...props}
    />
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  ...props
}: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      render={gliding()}
      className={cn(choice, className)}
      {...props}
    >
      <MenuPrimitive.CheckboxItemIndicator className={mark}>
        <CheckIcon />
      </MenuPrimitive.CheckboxItemIndicator>
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuRadioGroup(props: MenuPrimitive.RadioGroup.Props) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      render={gliding()}
      className={cn(choice, className)}
      {...props}
    >
      <MenuPrimitive.RadioItemIndicator className={mark}>
        <CheckIcon />
      </MenuPrimitive.RadioItemIndicator>
      {children}
    </MenuPrimitive.RadioItem>
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1.5 my-1.5 h-px bg-border", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
};
