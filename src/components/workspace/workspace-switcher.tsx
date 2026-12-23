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

type Choice = { name: string; linkName: string };

export function WorkspaceSwitcher({
  current,
  workspaces,
}: {
  current: Choice;
  workspaces: Choice[];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" className="min-w-0 shrink" />}
      >
        <span className="sr-only">Switch Workspace. Current: </span>
        <span className="truncate">{current.name}</span>
        <ChevronsUpDownIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto max-w-72 min-w-48">
        {workspaces.map(({ name, linkName }) => {
          const isCurrent = linkName === current.linkName;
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
              <span className="truncate">{name}</span>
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
