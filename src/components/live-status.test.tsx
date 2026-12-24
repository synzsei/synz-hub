import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { LiveStatus } from "@/components/live-status";
import { newQueryClient } from "@/components/query-provider";
import { useLive } from "@/lib/use-live";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  router.refresh.mockClear();
});

const Words = () => <p>{useLive<string>("/words")}</p>;
const seconds = (count: number) =>
  act(() => vi.advanceTimersByTimeAsync(count * 1000));

/** Shows a page. The server answers whatever `server` says at the time. */
async function setup() {
  const server = { reads: 0, answer: () => Response.json("first") };
  vi.stubGlobal("fetch", async () => {
    server.reads++;
    return server.answer();
  });
  const client = newQueryClient();
  client.setQueryData(["/words"], "first");
  render(
    <QueryClientProvider client={client}>
      <Words />
      <LiveStatus />
    </QueryClientProvider>,
  );
  await seconds(0);
  return server;
}

test("someone else's change shows within 10 seconds", async () => {
  const server = await setup();
  server.answer = () => Response.json("theirs");
  await seconds(9);
  expect(screen.queryByText("theirs")).toBeNull();
  await seconds(1.1);
  expect(screen.queryByText("theirs")).not.toBeNull();
});

test("a hidden page doesn't refresh, and catches up when it's shown", async () => {
  const server = await setup();
  const show = (visibility: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
    window.dispatchEvent(new Event("visibilitychange"));
  };
  show("hidden");
  server.answer = () => Response.json("theirs");
  await seconds(60);
  expect(server.reads).toBe(0);

  show("visible");
  await seconds(0.1);
  expect(screen.queryByText("theirs")).not.toBeNull();
  vi.restoreAllMocks();
});

test("a lost connection shows a message until it's back", async () => {
  const server = await setup();
  server.answer = () => {
    throw new TypeError("Failed to fetch");
  };
  await seconds(13);
  expect(screen.getByRole("status").textContent).toContain("out of date");
  expect(screen.queryByText("first")).not.toBeNull();
  await seconds(30);
  expect(screen.queryByRole("status")).not.toBeNull();

  server.answer = () => Response.json("back");
  await seconds(13);
  expect(screen.queryByText("back")).not.toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
  expect(router.refresh).not.toHaveBeenCalled();
});

test("a page whose data is gone is left to the server, once", async () => {
  const server = await setup();
  server.answer = () => Response.json({ message: "Gone." }, { status: 404 });
  await seconds(35);
  expect(router.refresh).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("status")).toBeNull();
});
