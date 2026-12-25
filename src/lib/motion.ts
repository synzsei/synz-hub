import { useSyncExternalStore } from "react";

/**
 * How long a change takes to show, in milliseconds, for motion that isn't in
 * CSS. It's decided in globals.css, where less motion makes it 0.
 */
export function motionTime(): number {
  const time = getComputedStyle(document.documentElement)
    .getPropertyValue("--motion")
    .trim();
  const number = parseFloat(time) || 0;
  return time.endsWith("ms") ? number : number * 1000;
}

/** Someone can ask their device for less motion at any moment. */
function subscribe(onChange: () => void) {
  const less = window.matchMedia("(prefers-reduced-motion: reduce)");
  less.addEventListener("change", onChange);
  return () => less.removeEventListener("change", onChange);
}

/**
 * The same for components. The server doesn't know it, so it can't decide what
 * they draw. The browser uses the real time from the start: a change right after
 * would make React draw again what the server is still sending.
 */
export const useMotionTime = () =>
  useSyncExternalStore(
    subscribe,
    motionTime,
    typeof window === "undefined" ? () => 0 : motionTime,
  );
