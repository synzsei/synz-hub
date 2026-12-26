"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** Until the app is loaded again. */
let hasEntered = false;

/**
 * Holds Home's cards, which make an entrance the first time any are shown: they
 * rise in one after the other, while their numbers count up and bars fill.
 *
 * All of that is CSS, in globals.css, so that it starts when the page first
 * shows and not only when React runs. This decides whether there is one.
 */
export function Entrance(props: React.ComponentProps<"div">) {
  const [isEntering, setIsEntering] = useState(() => !hasEntered);
  const holder = useRef<HTMLDivElement>(null);
  const isShown = useRef(false);

  useEffect(() => {
    if (!isEntering) return;
    hasEntered = true;
    isShown.current = true;
    void whenStill(holder.current!).then(() => setIsEntering(false));
    return () => {
      isShown.current = false;
      // Next.js keeps a page that someone leaves, and it would start over when
      // they come back. In development, React only seems to leave.
      queueMicrotask(() => {
        if (!isShown.current) setIsEntering(false);
      });
    };
  }, [isEntering]);

  return (
    <div
      ref={holder}
      data-entrance={isEntering ? "" : undefined}
      {...props}
    />
  );
}

/** Waits until nothing in this moves any more. */
async function whenStill(element: HTMLElement) {
  // By then the browser's day is known, and so is what's Overdue.
  await new Promise(requestAnimationFrame);
  for (;;) {
    const moving = element
      .getAnimations({ subtree: true })
      .filter(({ playState }) => playState !== "finished");
    if (moving.length === 0) return;
    await Promise.allSettled(moving.map(({ finished }) => finished));
  }
}

/**
 * A number that counts up during the entrance. Only what's painted counts:
 * its text, which screen readers have, is the final number from the start.
 */
export function EntranceNumber({
  children,
  align = "start",
}: {
  children: number;
  /** The side at which it stays in place while it gets longer. */
  align?: "start" | "end";
}) {
  return (
    <span
      className={cn("entrance-number", align === "end" && "justify-end")}
      style={{ "--number": children } as React.CSSProperties}
    >
      {children}
    </span>
  );
}
