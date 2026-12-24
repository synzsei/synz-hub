import { useSyncExternalStore } from "react";

export const themes = ["device", "light", "dark"] as const;
/** Light, dark, or whichever of the two the device uses. */
export type Theme = (typeof themes)[number];

/** Where the browser remembers a choice. Without one, the device decides. */
const KEY = "theme";
const CHANGED = "themechange";

function chosenTheme(): Theme {
  try {
    const chosen = localStorage.getItem(KEY);
    return themes.find((theme) => theme === chosen) ?? "device";
  } catch {
    // Some browsers don't let the page remember anything.
    return "device";
  }
}

/** Makes the page look as chosen. The colors follow from the attribute. */
export function applyTheme(theme = chosenTheme()) {
  const page = document.documentElement;
  if (theme === "device") delete page.dataset.theme;
  else page.dataset.theme = theme;
}

export function chooseTheme(theme: Theme) {
  try {
    if (theme === "device") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Then it lasts until the page is loaded again.
  }
  applyTheme(theme);
  window.dispatchEvent(new Event(CHANGED));
}

/** Also hears of a choice made in another tab. */
function subscribe(onChange: () => void) {
  const changed = () => {
    applyTheme();
    onChange();
  };
  window.addEventListener("storage", changed);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** The Theme someone chose on this device. The server doesn't know it. */
export const useTheme = () =>
  useSyncExternalStore(subscribe, chosenTheme, () => "device" as const);

/**
 * Does the same as `applyTheme`, but while the browser is still reading the
 * page, so that nothing shows in the wrong colors first.
 */
export const themeScript = `try{const t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;
