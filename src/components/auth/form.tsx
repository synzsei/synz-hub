"use client";

import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function TextField({
  label,
  name,
  hint,
  ...props
}: React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  hint?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        name={name}
        required
        aria-describedby={hint ? `${name}-hint` : undefined}
        {...props}
      />
      {hint && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

export function Message({
  kind = "info",
  children,
}: {
  kind?: "info" | "error";
  children: React.ReactNode;
}) {
  return (
    <Alert
      variant={kind === "error" ? "destructive" : "default"}
      role={kind === "error" ? "alert" : "status"}
    >
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

/**
 * A form that shows one error at a time and can't be sent twice at once.
 * `onSubmit` returns an error message, or nothing if it worked.
 */
export function AuthForm({
  submitLabel,
  submitVariant,
  onSubmit,
  children,
}: {
  submitLabel: React.ReactNode;
  submitVariant?: React.ComponentProps<typeof Button>["variant"];
  onSubmit: (values: Record<string, string>) => Promise<string | void>;
  children?: React.ReactNode;
}) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;

    setPending(true);
    setError(undefined);
    try {
      setError((await onSubmit(values)) ?? undefined);
    } catch {
      setError("Couldn't reach Synz Hub. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    // Without JavaScript this must not put a password in the address bar.
    <form method="post" onSubmit={submit} className="flex flex-col gap-4">
      {error && <Message kind="error">{error}</Message>}
      {children}
      <Button type="submit" variant={submitVariant} disabled={pending}>
        {pending ? "One moment…" : submitLabel}
      </Button>
    </form>
  );
}
