import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { PageError } from "./page-error";

afterEach(cleanup);

test("a page that failed can be tried again, or left", () => {
  const retry = vi.fn();
  render(<PageError error={new Error("Oops")} retry={retry} />);

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
  expect(
    screen
      .getByRole("link", { name: "Go to your Workspaces" })
      .getAttribute("href"),
  ).toBe("/");
});
