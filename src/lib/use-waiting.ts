import { useLayoutEffect, useSyncExternalStore } from "react";

/** How long after the last key someone is still typing, in milliseconds. */
const TYPING = 5_000;
const TEXT_FIELD =
  "textarea, input:not([type=radio], [type=checkbox], [type=button], [type=submit])";

const listeners = new Set<() => void>();
/** How many Tasks are held now. Next.js can keep several boards. */
let held = 0;
let typing:
  | { field: Element; end: ReturnType<typeof setTimeout>; isOver?: boolean }
  | undefined;
/** Whether something is pressed with the mouse, or a finger just tapped it. */
let isPressing = false;

const isWaiting = () => held > 0 || typing !== undefined;

/** Changes one of the reasons to wait. */
function set(change: () => void) {
  const before = isWaiting();
  change();
  if (isWaiting() !== before) listeners.forEach((listener) => listener());
}

function stopTyping() {
  clearTimeout(typing?.end);
  if (typing && isPressing) {
    // A press only counts if what's pressed is still there when it's let go.
    // The browser may never say that it was, so this doesn't wait forever.
    typing = { ...typing, isOver: true, end: setTimeout(endPress, TYPING) };
    return;
  }
  set(() => (typing = undefined));
}

function press({ button }: MouseEvent) {
  if (button === 0) isPressing = true;
}

function endPress() {
  isPressing = false;
  if (typing?.isOver) stopTyping();
}

/** The click comes right after this. */
const letGo = () => void setTimeout(endPress);

function type({ target }: Event) {
  if (!(target instanceof Element) || !target.matches(TEXT_FIELD)) return;
  // The same key may have closed its field already, like Enter in search.
  if (target !== document.activeElement) return;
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
/** These have to be heard whatever the page does with them. */
const presses = [
  ["mousedown", press],
  ["mouseup", letGo],
  ["dragend", letGo],
] as const;

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    for (const [name, react] of events) addEventListener(name, react);
    for (const [name, react] of presses) addEventListener(name, react, true);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    for (const [name, react] of events) removeEventListener(name, react);
    for (const [name, react] of presses) removeEventListener(name, react, true);
    isPressing = false;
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
