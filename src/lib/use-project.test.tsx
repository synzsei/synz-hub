import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { apiPaths } from "@/lib/api-paths";
import { useProject } from "@/lib/use-project";

afterEach(() => vi.unstubAllGlobals());

test("a page of a Project that someone deletes doesn't break", async () => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const client = new QueryClient();
  const path = [apiPaths.projects("acme")];
  client.setQueryData(path, [{ name: "Website", prefix: "WEB" }]);
  const { result } = renderHook(() => useProject("acme", "WEB"), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  expect(result.current.name).toBe("Website");

  await act(async () => {
    client.setQueryData(path, []);
    await new Promise((resolve) => setTimeout(resolve));
  });
  expect(result.current.name).toBe("");
});
