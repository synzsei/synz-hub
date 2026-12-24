"use client";

import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { OpenWorkspace } from "@/server/data/workspaces";

export type WorkspaceChoice = { name: string; linkName: string };

/** Shows which Workspace is open, and leads to the User's others. */
export function WorkspaceSwitcher({
  linkName: current,
  workspaces,
}: {
  linkName: string;
  workspaces: WorkspaceChoice[];
}) {
  const { name } = useLive<OpenWorkspace>(apiPaths.workspace(current));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="min-w-0 shrink justify-between px-2 font-semibold max-md:mr-auto"
          />
        }
      >
        <span className="sr-only">Switch Workspace. Current: </span>
        <span className="truncate">{name}</span>
        <ChevronsUpDownIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-w-72 min-w-48">
        {workspaces.map(({ name: other, linkName }) => {
          const isCurrent = linkName === current;
          return (
            <DropdownMenuItem
              key={linkName}
              render={
                <Link
                  href={`/${linkName}`}
                  aria-current={isCurrent ? "true" : undefined}
                />
              }
            >
              <span className="truncate">{isCurrent ? name : other}</span>
              {isCurrent && <CheckIcon aria-hidden className="ml-auto" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/new-workspace" />}>
          <PlusIcon aria-hidden />
          Create a Workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
