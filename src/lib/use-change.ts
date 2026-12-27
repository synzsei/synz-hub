import {
  type QueryClient,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";

import { useIsWaiting } from "@/lib/use-waiting";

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
  /**
   * Opens another page once this is saved, for when the page it's on is gone by
   * then. So that page doesn't look for its data again.
   */
  leave?: () => void;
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
    onSuccess: async (_, { leave }) => {
      await reload(client, leave ? "none" : "active");
      leave?.();
    },
    onError: () => void reload(client),
  });
  /** Resolves to nothing if it worked, or to the message to show if not. */
  return (change: Change): Promise<string | undefined> =>
    mutateAsync(change).then(
      () => undefined,
      (error) => (error instanceof Refused ? error.message : NO_CONNECTION),
    );
}

/** Marks all data as old, and loads again what the page shows. */
const reload = (
  client: QueryClient,
  refetchType: "active" | "none" = "active",
) => client.invalidateQueries({ refetchType });

/**
 * What to show of the newest data at an address: with all changes that aren't
 * saved yet, and without others' while those have to wait.
 */
export function useShown<T>(path: string, newest: T): T {
  const isWaiting = useIsWaiting();
  const changes = useMutationState({
    filters: { mutationKey: CHANGE },
    select: ({ mutationId, state }) => ({
      id: mutationId,
      status: state.status,
      // Right when it's made, it doesn't know its change yet.
      edits: (state.variables as Change | undefined)?.edits ?? [],
    }),
  });
  const pending = changes.filter(({ status }) => status === "pending");
  const isBack = useIsBack(isWaiting);
  const [last, setLast] = useState({ path, data: newest, pending });

  let data = last.data;
  if (!isWaiting || isBack || last.path !== path) data = newest;
  else {
    // The viewer's own changes don't wait. One that was just saved goes on
    // being shown. What it did beyond its edits only the newest data can tell.
    for (const { id } of last.pending) {
      const saved = changes.find((change) => change.id === id);
      if (saved?.status !== "success") continue;
      const isEdited = saved.edits.some((edit) => edit.path === path);
      data = isEdited ? withEdits(data, path, [saved]) : newest;
    }
  }
  const ids = (changes: typeof pending) => changes.map(({ id }) => id).join();
  if (
    data !== last.data ||
    path !== last.path ||
    ids(pending) !== ids(last.pending)
  ) {
    setLast({ path, data, pending });
  }
  return withEdits(data, path, pending);
}

/**
 * Whether this page was left and is shown again, until nothing has to wait.
 * Next.js keeps it as it was, and what it showed then is old by now.
 */
function useIsBack(isWaiting: boolean) {
  const [isBack, setIsBack] = useState(false);
  useLayoutEffect(() => {
    // Only here, because a page is also rendered while it's hidden.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isWaiting) setIsBack(false);
  }, [isWaiting]);
  useLayoutEffect(() => () => setIsBack(true), []);
  return isBack;
}

const withEdits = <T>(data: T, path: string, changes: { edits: Edit[] }[]): T =>
  changes
    .flatMap(({ edits }) => edits)
    .filter((edit) => edit.path === path)
    .reduce((data, { apply }) => apply(data) as T, data);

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
 * For buttons and menus. The change's edits are shown right away, and several
 * changes can be on their way at once. `outcome` is the message about the last
 * one: what went wrong, or `done` once it worked. `change` resolves to whether
 * it worked.
 */
export function useInstantChange() {
  const sendChange = useSend();
  const [outcome, setOutcome] = useState<{
    kind: "info" | "error";
    children: string;
  }>();
  const last = useRef(0);
  // Next.js keeps this page after leaving it. Coming back, this is old news.
  useLayoutEffect(() => () => setOutcome(undefined), []);

  async function change(change: Change, done?: string): Promise<boolean> {
    const number = ++last.current;
    setOutcome(undefined);
    const problem = await sendChange(change);
    if (problem) setOutcome({ kind: "error", children: problem });
    // A later change may have failed already, which matters more.
    else if (done && number === last.current) {
      setOutcome({ kind: "info", children: done });
    }
    return !problem;
  }

  return { change, outcome };
}
