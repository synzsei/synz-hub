/** ⌘K or Ctrl+K. */
export const isSearchShortcut = (event: KeyboardEvent) =>
  event.key.toLowerCase() === "k" &&
  !event.shiftKey &&
  !event.altKey &&
  event.metaKey !== event.ctrlKey;

/** The button that opens search, which has `data-starting` until React runs. */
type SearchButton = HTMLElement & { wasAsked?: boolean };

/**
 * Notes when someone presses the shortcut before React listens for it. Without
 * this, the browser would open its own search.
 */
export const searchShortcutScript = `addEventListener("keydown",e=>{const b=document.querySelector("[data-starting]");if(b&&e.key.toLowerCase()==="k"&&!e.shiftKey&&!e.altKey&&e.metaKey!==e.ctrlKey){e.preventDefault();b.wasAsked=true}})`;

/** Whether someone did. Says so only once. */
export function wasSearchAsked(button: SearchButton) {
  const { wasAsked = false } = button;
  delete button.wasAsked;
  return wasAsked;
}
