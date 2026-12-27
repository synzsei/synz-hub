import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import {
  type Choices,
  type Filters,
  isFiltered,
  readFilters,
  readSort,
  type TaskSort,
  withParam,
} from "@/lib/task-filters";

export type TaskFilters<Name extends string> = {
  choices: Choices<Name>;
  chosen: Filters<Name>;
  sort: TaskSort | null;
  isFiltered: boolean;
  choose: (name: Name, value: string, isChosen: boolean) => void;
  sortBy: (sort: TaskSort | null) => void;
  clear: () => void;
  /** Changes any other part of the address. */
  set: (name: string, values: string[]) => void;
};

/** The filters and sort in the address, and functions that change them there. */
export function useTaskFilters<Name extends string>(
  choices: Choices<Name>,
): TaskFilters<Name> {
  const params = useSearchParams();
  const pathname = usePathname();
  const chosen = useMemo(() => readFilters(params, choices), [params, choices]);

  // Next.js notices this, without asking the server for the page again. That
  // takes a moment, so the address may already be ahead of `params`.
  const change = (to: (now: URLSearchParams) => URLSearchParams) =>
    window.history.replaceState(
      null,
      "",
      `${pathname}?${to(new URLSearchParams(window.location.search))}`.replace(
        /\?$/,
        "",
      ),
    );

  return {
    choices,
    chosen,
    sort: readSort(params),
    isFiltered: isFiltered(chosen),
    choose: (name, value, isChosen) =>
      change((now) => {
        const others = readFilters(now, choices)[name].filter(
          (other) => other !== value,
        );
        return withParam(now, name, isChosen ? [...others, value] : others);
      }),
    set: (name, values) => change((now) => withParam(now, name, values)),
    sortBy: (sort) =>
      change((now) => withParam(now, "sort", sort ? [sort] : [])),
    clear: () =>
      change((now) =>
        Object.keys(choices).reduce(
          (params, name) => withParam(params, name, []),
          now,
        ),
      ),
  };
}
