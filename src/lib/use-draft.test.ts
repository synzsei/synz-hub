import { act, renderHook } from "@testing-library/react";
import { expect, test } from "vitest";

import { useDraft } from "@/lib/use-draft";

test("a form follows the newest data until someone types, and again once saved", () => {
  const { result, rerender } = renderHook(useDraft<{ name: string }>, {
    initialProps: { name: "Site" },
  });
  rerender({ name: "Theirs" });
  expect(result.current.before).toEqual({ name: "Theirs" });

  const { key } = result.current;
  act(() => result.current.edit());
  rerender({ name: "Theirs again" });
  expect(result.current).toMatchObject({ key, before: { name: "Theirs" } });

  act(() => result.current.finish());
  expect(result.current.before).toEqual({ name: "Theirs again" });
  expect(result.current.key).not.toBe(key);
});
