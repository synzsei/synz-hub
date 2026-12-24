import {
  type QueryClient,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";

type Method = "POST" | "PATCH" | "DELETE";

/** What a change does to the data at one address of the API. */
export type Edit = {
  path: string;
  // Each address has its own type of data, which only its callers know.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  apply: (data: any) => unknown;
};

export type Change = {
  method: Method;
  path: string;
  fields?: object;
  /** Shown right away, until the server answers. */
  edits?: Edit[];
};

const CHANGE = ["change"];

export const NO_CONNECTION =
  "Couldn't reach Synz Hub. Check your connection and try again.";

/** Refused by the server. The message is safe to show. */
class Refused extends Error {}

async function send({ method, path, fields }: Change): Promise<void> {
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(fields ?? {}),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    throw new Refused(NO_CONNECTION);
  });
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  throw new Refused(body?.message ?? "Something went wrong. Please try again.");
}

function useSend() {
  const client = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationKey: CHANGE,
    // One at a time, so they reach the server in the order they were made.
    scope: { id: "changes" },
    // Without a connection, fail right away instead of waiting for one.
    networkMode: "always",
    mutationFn: send,
    // Its edits are shown until this is over, so wait for the new data. After a
    // refusal they must go right away, and the page may have been out of date.
    onSuccess: () => reload(client),
    onError: () => void reload(client),
  });
  /** Resolves to nothing if it worked, or to the message to show if not. */
  return (change: Change): Promise<string | undefined> =>
    mutateAsync(change).then(
      () => undefined,
      (error) => (error instanceof Refused ? error.message : NO_CONNECTION),
    );
}

const reload = (client: QueryClient) => client.invalidateQueries();

/** The data at an address with all changes that aren't saved yet. */
export function useUnsaved<T>(path: string, saved: T): T {
  const edits = useMutationState({
    filters: { mutationKey: CHANGE, status: "pending" },
    select: ({ state }) => (state.variables as Change).edits ?? [],
  });
  return edits
    .flat()
    .filter((edit) => edit.path === path)
    .reduce((data, { apply }) => apply(data) as T, saved);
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
  return (fields: object, edits?: Edit[]) =>
    sendChange({ method, path, fields, edits });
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
      const problem = await sendChange(change);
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

/**
 * For changes that are shown right away. Several can be on their way at once.
 * `problem` says why the last one was undone, if it was.
 */
export function useInstantChange() {
  const sendChange = useSend();
  const [problem, setProblem] = useState<string>();
  useLayoutEffect(() => () => setProblem(undefined), []);

  async function change(change: Change) {
    setProblem(undefined);
    const problem = await sendChange(change);
    if (problem) setProblem(problem);
  }

  return { change, problem };
}
