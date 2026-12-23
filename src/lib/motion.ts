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
