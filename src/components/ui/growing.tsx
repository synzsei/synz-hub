"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { useLayoutEffect, useRef } from "react";

import { popup } from "@/components/ui/popup";
import type { Opener } from "@/lib/opener";
import { cn } from "@/lib/utils";

/**
 * What opens above the page. It grows out of the button that opened it, and
 * shrinks back into it. Only its surface changes size, while what's on it stays
 * in place, so nothing is stretched, and all of it can be pressed right away.
 */
export function Growing({
  isOpen,
  opener,
  behind,
  children,
  ...props
}: useRender.ComponentProps<"div"> & {
  isOpen: boolean;
  opener?: Opener;
  /** Goes on the surface, but behind the rest. */
  behind?: React.ReactNode;
}) {
  const element = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const growing = element.current!;
    /** Notes how far each side is from that of the button. */
    const aim = () => {
      const from = opener?.getBoundingClientRect();
      if (!from?.width) return;
      const to = growing.getBoundingClientRect();
      const sides = {
        top: from.top - to.top,
        left: from.left - to.left,
        right: to.right - from.right,
        bottom: to.bottom - from.bottom,
      };
      for (const [side, distance] of Object.entries(sides)) {
        growing.style.setProperty(`--from-${side}`, `${distance}px`);
      }
    };

    if (isOpen) {
      // It gets its place first, and only starts with the next frame.
      const frame = requestAnimationFrame(aim);
      return () => cancelAnimationFrame(frame);
    }
    aim();
    // Now, so that nobody has to wait until it's gone to use the keyboard.
    if (growing.contains(document.activeElement)) opener?.focus();
  }, [isOpen, opener]);

  return useRender({
    ref: element,
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "growing flex flex-col p-px outline-none",
          !isOpen && "pointer-events-none",
        ),
        children: (
          <>
            <div
              data-slot="growing-surface"
              className={cn(
                popup,
                "growing-surface pointer-events-none absolute overflow-hidden",
              )}
            >
              {behind}
            </div>
            <div className="growing-content relative flex min-h-0 flex-col overflow-x-hidden overflow-y-auto">
              {children}
            </div>
          </>
        ),
      },
      props,
    ),
  });
}
