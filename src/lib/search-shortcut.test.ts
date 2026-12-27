import { expect, test } from "vitest";

import {
  isSearchShortcut,
  searchShortcutScript,
  wasSearchAsked,
} from "@/lib/search-shortcut";

test("the shortcut is the same before React runs as after", () => {
  const button = document.createElement("button");
  button.dataset.starting = "";
  document.body.append(button);
  new Function(searchShortcutScript)();
  const press = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent("keydown", { ...init, cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  let asked = 0;
  for (const key of ["k", "K", "j"]) {
    for (let held = 0; held < 16; held++) {
      const event = press({
        key,
        ctrlKey: !!(held & 1),
        metaKey: !!(held & 2),
        shiftKey: !!(held & 4),
        altKey: !!(held & 8),
      });
      const isAsked = wasSearchAsked(button);
      expect(isAsked, `${key} ${held}`).toBe(isSearchShortcut(event));
      expect(event.defaultPrevented).toBe(isAsked);
      if (isAsked) asked++;
    }
  }
  // With Ctrl or with ⌘, and with Caps Lock too.
  expect(asked).toBe(4);

  // From then on, the app listens itself.
  delete button.dataset.starting;
  press({ key: "k", ctrlKey: true });
  expect(wasSearchAsked(button)).toBe(false);
});
