/** What something above the page opens from, and goes back to. */
export type Opener = {
  /** Where the button is, or was last if it's gone by now. */
  getBoundingClientRect: () => DOMRect;
  contextElement: Element | undefined;
  focus: () => void;
};

/** The focus goes back to the button, unless something else had it. */
export function openerOf(
  button: Element | null | undefined,
  hadFocus: Element | null | undefined = button,
): Opener {
  let box = new DOMRect();
  return {
    getBoundingClientRect() {
      if (button?.isConnected) box = button.getBoundingClientRect();
      return box;
    },
    contextElement: button ?? undefined,
    focus() {
      if (hadFocus instanceof HTMLElement) {
        hadFocus.focus({ preventScroll: true });
      }
    },
  };
}
