"use client";

import { ChevronDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type Role, roleNames } from "@/lib/permissions";

/** Shows a Role and lets the viewer choose another. */
export function RoleMenu({
  label,
  role,
  choices,
  onChoose,
}: {
  label: string;
  role: Role;
  choices: Role[];
  onChoose: (role: Role) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        <span className="sr-only">{label}. Current: </span>
        {roleNames[role]}
        <ChevronDownIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuRadioGroup
          value={role}
          onValueChange={(chosen) => {
            if (chosen !== role) onChoose(chosen);
          }}
        >
          {choices.map((choice) => (
            <DropdownMenuRadioItem key={choice} value={choice} closeOnClick>
              {roleNames[choice]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
