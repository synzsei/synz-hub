"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type TaskSort, taskSorts } from "@/lib/task-filters";
import type { TaskFilters } from "@/lib/use-task-filters";

/** Chooses which Tasks to show, and in which order. */
export function TaskFilterBar<Name extends string>({
  filters: { choices, chosen, sort, isFiltered, choose, sortBy, clear },
  labels,
  unsorted,
}: {
  filters: TaskFilters<Name>;
  /** What each filter is called, in the order to show them. */
  labels: Record<Name, string>;
  /** What the order is called without a sort. */
  unsorted: string;
}) {
  const sortId = useId();

  return (
    <div
      role="group"
      aria-label="Filters"
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      {(Object.keys(labels) as Name[]).map((name) => {
        const count = chosen[name].length;
        return (
          <DropdownMenu key={name}>
            <DropdownMenuTrigger
              render={
                <Button
                  variant={count > 0 ? "secondary" : "outline"}
                  size="sm"
                />
              }
            >
              {labels[name]}
              {count > 0 && (
                <span>
                  :{" "}
                  {count === 1
                    ? labelOf(choices[name], chosen[name][0])
                    : count}
                </span>
              )}
              <ChevronDownIcon aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-40">
              {choices[name].map(({ value, label }) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={chosen[name].includes(value)}
                  onCheckedChange={(isChosen) =>
                    choose(
                      name,
                      isChosen
                        ? [...chosen[name], value]
                        : chosen[name].filter((other) => other !== value),
                    )
                  }
                >
                  <span className="max-w-60 truncate">{label}</span>
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
      {isFiltered && (
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear filters
        </Button>
      )}
      <span className="flex items-center gap-2">
        <label htmlFor={sortId} className="text-muted-foreground">
          Sort by
        </label>
        <select
          id={sortId}
          value={sort ?? ""}
          onChange={(event) =>
            sortBy((event.target.value || null) as TaskSort | null)
          }
          className="h-7 rounded-lg border border-input bg-background px-1.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">{unsorted}</option>
          {Object.entries(taskSorts).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}

const labelOf = (choices: { value: string; label: string }[], value: string) =>
  choices.find((choice) => choice.value === value)?.label;
