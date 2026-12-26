import { spring, type Transition } from "motion/react";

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

/**
 * The same time for Motion, as a spring that doesn't overshoot. Motion's own
 * setting for less motion would still let things fade, but without any time
 * nothing does. A `share` of the time makes it faster.
 */
export function motionSpring(share = 1): Transition {
  const time = motionTime() * share;
  return time === 0
    ? { duration: 0 }
    : { type: "spring", visualDuration: time / 1000, bounce: 0 };
}

/** The same spring for `element.animate`, where the browser does the moving. */
export function glideTiming(): { duration: number; easing: string } {
  const time = motionTime();
  if (time === 0) return { duration: 0, easing: "linear" };
  const css = spring({
    keyframes: [0, 1],
    visualDuration: time / 1000,
    bounce: 0,
  }).toString();
  // A time and an easing: "500ms linear(…)".
  return {
    duration: parseFloat(css),
    easing: css.slice(css.indexOf("linear")),
  };
}
