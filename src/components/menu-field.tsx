"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { control } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A choice that's saved at once, from a menu. In a form that's sent, use
 * `SelectField`.
 */
export function MenuField<Value extends string>({
  label,
  value,
  choices,
  onChoose,
  ...props
}: {
  label: string;
  value: Value;
  /** A `mark` goes before the name, such as its color. */
  choices: { value: Value; name: string; mark?: React.ReactNode }[];
  onChoose: (value: Value) => void;
  disabled?: boolean;
  "data-shown"?: "focus";
}) {
  const id = useId();
  const chosen = choices.find((choice) => choice.value === value);

  return (
    <Field>
      <FieldLabel id={`${id}-label`} htmlFor={id}>
        {label}
      </FieldLabel>
      <DropdownMenu>
        <DropdownMenuTrigger
          id={id}
          aria-labelledby={`${id}-label ${id}-chosen`}
          className={cn(
            control,
            "flex min-h-control items-center gap-1.5 text-left",
          )}
          {...props}
        >
          {chosen?.mark}
          <span id={`${id}-chosen`} className="min-w-0 truncate">
            {chosen?.name}
          </span>
          <ChevronDownIcon
            aria-hidden
            className="ml-auto size-4 shrink-0 text-muted-foreground"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-labelledby={`${id}-label`}>
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next: Value) => {
              if (next !== value) onChoose(next);
            }}
          >
            {choices.map(({ value, name, mark }) => (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                {mark}
                <span className="min-w-0 truncate">{name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </Field>
  );
}
