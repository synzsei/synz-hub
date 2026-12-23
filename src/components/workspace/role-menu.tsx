"use client";

import { ChevronDownIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Message } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type Role, roleNames } from "@/lib/permissions";
import { useChange } from "@/lib/use-change";

/** Shows a Member's Role and lets someone who manages them change it. */
export function RoleMenu({
  linkName,
  userId,
  name,
  role,
  choices,
}: {
  linkName: string;
  userId: string;
  name: string;
  role: Role;
  choices: Role[];
}) {
  const router = useRouter();
  const change = useChange(
    "PATCH",
    `/api/workspaces/${linkName}/members/${userId}`,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function choose(chosen: Role) {
    if (pending || chosen === role) return;
    setPending(true);
    setError(undefined);
    try {
      const problem = await change({ role: chosen });
      setError(problem);
      // Refused or not, the page may be showing something out of date.
      router.refresh();
    } catch {
      setError("Couldn't reach Synz Hub. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-busy={pending}
          render={<Button variant="outline" size="sm" />}
        >
          <span className="sr-only">Change the Role of {name}. Current: </span>
          {roleNames[role]}
          <ChevronDownIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuRadioGroup value={role} onValueChange={choose}>
            {choices.map((choice) => (
              <DropdownMenuRadioItem key={choice} value={choice} closeOnClick>
                {roleNames[choice]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && (
        <div className="basis-full">
          <Message kind="error">{error}</Message>
        </div>
      )}
    </>
  );
}
