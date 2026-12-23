import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { DeleteAccount } from "./delete-account";

const { deleteUser } = vi.hoisted(() => ({ deleteUser: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ authClient: { deleteUser } }));

afterEach(cleanup);

const zoe = {
  email: "zoe@example.com",
  hasPassword: false,
  signedInJustNow: false,
  onlyOwnerOf: [],
};
const deleteButton = () =>
  screen.queryByRole("button", { name: "Delete zoe@example.com for good" });

test("someone with a password enters it", async () => {
  deleteUser.mockResolvedValue({ error: { code: "INVALID_PASSWORD" } });
  render(<DeleteAccount {...zoe} hasPassword />);

  fireEvent.change(screen.getByLabelText("Your password"), {
    target: { value: "wrong-one" },
  });
  fireEvent.click(deleteButton()!);
  expect((await screen.findByRole("alert")).textContent).toBe(
    "That isn't your password.",
  );
  expect(deleteUser).toHaveBeenCalledWith({ password: "wrong-one" });
});

test("someone without a password goes to Google first", () => {
  const { rerender } = render(<DeleteAccount {...zoe} />);
  expect(deleteButton()).toBeNull();
  expect(
    screen.getByRole("button", { name: "Confirm it's you with Google" }),
  ).toBeTruthy();

  rerender(<DeleteAccount {...zoe} signedInJustNow />);
  expect(deleteButton()).toBeTruthy();
  expect(screen.queryByLabelText("Your password")).toBeNull();
});

test("the only Owner sees which Workspaces hold them back", () => {
  render(
    <DeleteAccount
      {...zoe}
      hasPassword
      onlyOwnerOf={[{ name: "Garden Club", linkName: "garden" }]}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Garden Club" }).getAttribute("href"),
  ).toBe("/garden/members");
  expect(deleteButton()).toBeNull();
});
