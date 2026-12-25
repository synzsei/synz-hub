"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Holds items that share a background, which glides to the one that's chosen. A
 * fainter one follows the mouse. Both are only decoration: what's chosen has to
 * be marked for screen readers too.
 */
export function Glide({
  className,
  ...props
}: React.ComponentProps<typeof motion.div>) {
  return (
    // The name keeps apart what's in different groups.
    <LayoutGroup id={useId()}>
      <motion.div
        // Glides within the group, also when that moved on the page itself, as
        // the sidebar does by staying in place. Motion needs both for this.
        layout
        layoutRoot
        // The backgrounds stay behind the text of all items, but not further.
        className={cn("isolate", className)}
        {...props}
      />
    </LayoutGroup>
  );
}

const background = "absolute inset-0";
// In the style, because Motion keeps these corners round while it stretches.
const corners = { borderRadius: "var(--radius-md)" };

/** One item of a `Glide`. It can't have a background of its own. */
export function GlideItem({
  isChosen,
  render,
  children,
  ...props
}: useRender.ComponentProps<"div"> & { isChosen: boolean }) {
  const [isPointed, setIsPointed] = useState(false);

  return useRender({
    render,
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: "relative",
        ...(isChosen && { "data-chosen": "" }),
        onPointerEnter: ({ pointerType }) =>
          setIsPointed(pointerType === "mouse"),
        onPointerLeave: () => setIsPointed(false),
        children: (
          <>
            <AnimatePresence>
              {isPointed && (
                <motion.span
                  key="pointed"
                  data-slot="glide-pointed"
                  aria-hidden
                  layoutId="pointed"
                  className={cn(background, "-z-2 bg-muted")}
                  style={corners}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
              )}
            </AnimatePresence>
            {isChosen && (
              <motion.span
                data-slot="glide-chosen"
                aria-hidden
                layoutId="chosen"
                className={cn(background, "-z-1 bg-accent")}
                style={corners}
              />
            )}
            {children}
          </>
        ),
      },
      props,
    ),
  });
}
