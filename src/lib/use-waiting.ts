import { useLayoutEffect, useSyncExternalStore } from "react";

/** How long after the last key someone is still typing, in milliseconds. */
const TYPING = 5_000;
const TEXT_FIELD =
  "textarea, input:not([type=radio], [type=checkbox], [type=button], [type=submit])";

const listeners = new Set<() => void>();
/** How many Tasks are held now. Next.js can keep several boards. */
let held = 0;
let typing: { field: Element; end: ReturnType<typeof setTimeout> } | undefined;

const isWaiting = () => held > 0 || typing !== undefined;

/** Changes one of the reasons to wait. */
function set(change: () => void) {
  const before = isWaiting();
  change();
  if (isWaiting() !== before) listeners.forEach((listener) => listener());
}

function stopTyping() {
  clearTimeout(typing?.end);
  set(() => (typing = undefined));
}

function type({ target }: Event) {
  if (!(target instanceof Element) || !target.matches(TEXT_FIELD)) return;
  clearTimeout(typing?.end);
  set(() => (typing = { field: target, end: setTimeout(stopTyping, TYPING) }));
}

function leaveField({ target }: Event) {
  if (target === typing?.field) stopTyping();
}

/**
 * Every way of typing, also by voice or by pasting, and every way it ends. It
 * has to hear of them after React does. If the page were drawn again before
 * React knows what was typed, that would be undone.
 */
const events = [
  ["keydown", type],
  ["input", type],
  ["focusout", leaveField],
  ["submit", stopTyping],
] as const;

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    for (const [name, react] of events) addEventListener(name, react);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    for (const [name, react] of events) removeEventListener(name, react);
    stopTyping();
  };
}

/**
 * Whether others' changes have to wait, because someone is typing or holds a
 * Task. So nothing moves under their hands.
 */
export const useIsWaiting = () =>
  useSyncExternalStore(subscribe, isWaiting, () => false);

/** Has others' changes wait while something is held. */
export function useHold(isHeld: boolean) {
  useLayoutEffect(() => {
    if (!isHeld) return;
    set(() => held++);
    return () => set(() => held--);
  }, [isHeld]);
}
