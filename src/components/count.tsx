"use client";

import { animate } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

import { motionSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** All higher numbers look the same, so there's nothing to roll between them. */
const TOO_MANY = 100;
const labelOf = (count: number) => (count >= TOO_MANY ? "99+" : String(count));

/**
 * A number that stands out, such as of what's unread, or nothing if it's 0. A
 * new number rolls in like on a counter. Screen readers have it at once.
 */
export function Count({
  count: exact,
  of,
  className,
}: {
  count: number;
  /** What it counts, for screen readers. */
  of: string;
  className?: string;
}) {
  const count = Math.min(exact, TOO_MANY);
  const [last, setLast] = useState(count);
  const [isRolling, setIsRolling] = useState(false);
  if (count !== last) {
    setLast(count);
    setIsRolling(true);
  }

  const badge = useRef<HTMLSpanElement>(null);
  const lower = useRef<HTMLSpanElement>(null);
  const upper = useRef<HTMLSpanElement>(null);
  /** What it shows, which is between two numbers while it rolls. */
  const shown = useRef(count);
  useLayoutEffect(() => {
    if (!isRolling) return;
    const finish = () => {
      shown.current = count;
      setIsRolling(false);
    };
    const spring = motionSpring();
    if (spring.duration === 0) return finish();

    const show = (number: number) => {
      shown.current = number;
      const whole = Math.floor(number);
      const part = number - whole;
      lower.current!.textContent = labelOf(whole);
      lower.current!.style.translate = `0 ${-part * 100}%`;
      upper.current!.textContent = labelOf(whole + 1);
      upper.current!.style.translate = `0 ${(1 - part) * 100}%`;
      // It appears and leaves on the way from and to 0.
      badge.current!.style.opacity = String(Math.min(number, 1));
    };
    // At once, because Motion only starts with the next frame.
    show(shown.current);
    const roll = animate(shown.current, count, {
      ...spring,
      onUpdate: show,
      onComplete: finish,
    });
    return () => roll.stop();
  }, [count, isRolling]);

  if (count === 0 && !isRolling) return null;
  const rolling = "absolute inset-0 grid place-items-center";
  return (
    <span
      ref={badge}
      aria-hidden={count === 0}
      className={cn(
        "relative overflow-hidden rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground",
        className,
      )}
    >
      <span className={isRolling ? "opacity-0" : undefined}>
        {labelOf(count)}
      </span>
      {count > 0 && <span className="sr-only"> {of}</span>}
      {isRolling && (
        <span aria-hidden>
          <span ref={lower} className={rolling} />
          <span ref={upper} className={rolling} />
        </span>
      )}
    </span>
  );
}
