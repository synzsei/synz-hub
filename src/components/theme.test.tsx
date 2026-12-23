import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { ThemeMenu } from "@/components/theme";
import { chooseTheme, themeScript } from "@/lib/theme";

const shown = () => document.documentElement.dataset.theme;
/** What the browser does while it's still reading a page. */
const loadPage = () => {
  delete document.documentElement.dataset.theme;
  new Function(themeScript)();
};

afterEach(() => {
  vi.restoreAllMocks();
  chooseTheme("device");
});

test("a page follows the device until someone chooses", async () => {
  loadPage();
  expect(shown()).toBeUndefined();

  render(<ThemeMenu />);
  fireEvent.click(screen.getByRole("button", { name: /Same as device/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
  expect(shown()).toBe("dark");
  expect(screen.getByText("Light or dark:").parentElement!.textContent).toBe(
    "Light or dark: Dark",
  );

  loadPage();
  expect(shown()).toBe("dark");
  chooseTheme("device");
  loadPage();
  expect(shown()).toBeUndefined();
});

test("a choice in another tab shows here too", async () => {
  render(<ThemeMenu />);
  localStorage.setItem("theme", "light");
  fireEvent(window, new StorageEvent("storage", { key: "theme" }));
  expect(shown()).toBe("light");
  await screen.findByRole("button", { name: /Light$/ });
});

test("anything else that was remembered counts as no choice", () => {
  localStorage.setItem("theme", "purple");
  loadPage();
  expect(shown()).toBeUndefined();
  render(<ThemeMenu />);
  screen.getByRole("button", { name: /Same as device/ });
});

test("without anywhere to remember it, a choice lasts for the page", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Not allowed");
  });
  chooseTheme("dark");
  expect(shown()).toBe("dark");
});
