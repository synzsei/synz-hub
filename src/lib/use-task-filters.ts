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
  choose: (name: Name, values: string[]) => void;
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

  // Next.js notices this, without asking the server for the page again.
  const go = (params: URLSearchParams) =>
    window.history.replaceState(
      null,
      "",
      `${pathname}?${params}`.replace(/\?$/, ""),
    );

  return {
    choices,
    chosen,
    sort: readSort(params),
    isFiltered: isFiltered(chosen),
    choose: (name, values) => go(withParam(params, name, values)),
    set: (name, values) => go(withParam(params, name, values)),
    sortBy: (sort) => go(withParam(params, "sort", sort ? [sort] : [])),
    clear: () =>
      go(
        Object.keys(choices).reduce(
          (params, name) => withParam(params, name, []),
          new URLSearchParams(params),
        ),
      ),
  };
}
