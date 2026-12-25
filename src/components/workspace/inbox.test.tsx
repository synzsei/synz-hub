import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Glide } from "@/components/glide";
import { Inbox } from "@/components/workspace/inbox";
import { SidebarLink } from "@/components/workspace/sidebar-link";
import { UnreadCount } from "@/components/workspace/unread-count";
import { apiPaths } from "@/lib/api-paths";
import type { Notification } from "@/server/data/notifications";

vi.mock("next/navigation", () => ({ usePathname: () => "/acme/inbox" }));
afterEach(() => vi.unstubAllGlobals());

const notifications: Notification[] = [3, 2, 1].map((id) => ({
  id,
  reason: "assigned",
  by: { userId: "u2", name: "Sam" },
  task: { key: `WEB-${id}`, title: `Task ${id}` },
  commentId: null,
  at: "2027-01-05T10:00:00.000Z",
  isRead: id === 1,
}));

function setup() {
  const sent: unknown[] = [];
  const data: Record<string, unknown> = {
    [apiPaths.notifications("acme")]: notifications,
    [apiPaths.unread("acme")]: 2,
  };
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (!init?.method) return Promise.resolve(Response.json(data[path]));
    sent.push([path, JSON.parse(String(init.body))]);
    return new Promise(() => {});
  });
  const client = new QueryClient();
  for (const path in data) client.setQueryData([path], data[path]);
  render(
    <QueryClientProvider client={client}>
      <Glide>
        <SidebarLink href="/acme/inbox">
          Inbox
          <UnreadCount linkName="acme" />
        </SidebarLink>
      </Glide>
      <Inbox linkName="acme" />
    </QueryClientProvider>,
  );
  return sent;
}

const unread = () => [
  screen.getByRole("link", { name: /^Inbox/ }).textContent,
  screen.queryAllByRole("link", { name: /^Unread/ }).length,
];

test("opening a Notification marks it read right away", async () => {
  const sent = setup();
  expect(unread()).toEqual(["Inbox2 unread", 2]);
  const link = screen.getByRole("link", { name: /WEB-2/ });
  expect(link.getAttribute("href")).toBe("/acme/WEB-2");
  // The test has no router to follow it with.
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  await vi.waitFor(() => expect(unread()).toEqual(["Inbox1 unread", 1]));
  expect(sent).toEqual([["/api/workspaces/acme/notifications/2", {}]]);
});

test("all can be marked read together", async () => {
  const sent = setup();
  fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
  await vi.waitFor(() => expect(unread()).toEqual(["Inbox", 0]));
  await act(async () => {});
  expect(sent).toEqual([["/api/workspaces/acme/notifications", { upTo: 3 }]]);
  expect(screen.queryByRole("button", { name: /read/ })).toBeNull();
});
