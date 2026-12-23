import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";

type Method = "POST" | "PATCH" | "DELETE";
type Change = { method: Method; path: string; fields?: object };

export const NO_CONNECTION =
  "Couldn't reach Synz Hub. Check your connection and try again.";

/** Resolves to nothing if it worked, or to the message to show if refused. */
async function send({
  method,
  path,
  fields,
}: Change): Promise<string | undefined> {
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(fields ?? {}),
  });
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  return body?.message ?? "Something went wrong. Please try again.";
}

function useSend() {
  const client = useQueryClient();
  return useMutation({
    // One at a time, so they reach the server in the order they were made.
    scope: { id: "changes" },
    // Without a connection, fail right away instead of waiting for one.
    networkMode: "always",
    mutationFn: send,
    // Wait until the page shows the change. Also after a refusal, since the
    // page may have been out of date.
    onSettled: () => client.invalidateQueries(),
  }).mutateAsync;
}

/** Only what differs, so edits to different fields by two people both survive. */
export function changedFields<Fields extends Record<string, string>>(
  before: Fields,
  after: Record<string, string>,
): Partial<Fields> {
  return Object.fromEntries(
    Object.keys(before)
      .filter((field) => after[field] !== before[field])
      .map((field) => [field, after[field]]),
  ) as Partial<Fields>;
}

/**
 * For forms. Returns a function that sends changed fields to the server. It
 * resolves to nothing if that worked, or to the message to show if it was
 * refused.
 */
export function useChange(method: Method, path: string) {
  const sendChange = useSend();
  return (fields: object) => sendChange({ method, path, fields });
}

/**
 * For buttons and menus. `run` makes one change at a time, then loads the
 * page's data again. `outcome` says how the last one went. `done` is what to
 * say once it worked, or the page to go to if this one is gone.
 */
export function useAction() {
  const router = useRouter();
  const sendChange = useSend();
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<{
    kind: "info" | "error";
    text: string;
  }>();
  // Next.js keeps this page after leaving it. Coming back, this is old news.
  useLayoutEffect(() => () => setOutcome(undefined), []);

  function run(change: Change, done: string | { goTo: string }) {
    if (pending) return;
    setOutcome(undefined);
    startTransition(async () => {
      const problem = await sendChange(change).catch(() => NO_CONNECTION);
      // The pending state lasts until the page shows the new data. That's also
      // loaded after a refusal, since the page may have been out of date.
      startTransition(() => {
        if (problem) setOutcome({ kind: "error", text: problem });
        else if (typeof done === "string") {
          setOutcome({ kind: "info", text: done });
        } else router.replace(done.goTo);
        router.refresh();
      });
    });
  }

  return { run, pending, outcome };
}
