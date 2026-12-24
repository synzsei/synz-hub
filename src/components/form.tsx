"use client";

import { useId, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NO_CONNECTION } from "@/lib/use-change";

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
  // Next.js keeps hidden pages in the document. With the same id, this field
  // would also get the labels of theirs.
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        required
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

export function TextAreaField({
  label,
  ...props
}: React.ComponentProps<"textarea"> & { label: string }) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <textarea
        id={id}
        rows={4}
        className="field-sizing-content min-h-20 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
        {...props}
      />
    </Field>
  );
}

/** A choice from a short list. Its children are the options. */
export function SelectField({
  label,
  ...props
}: React.ComponentProps<"select"> & { label: string; name: string }) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        className="h-8 w-full rounded-lg border border-input bg-background px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        {...props}
      />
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
export function Form({
  submitLabel,
  submitVariant,
  onSubmit,
  onCancel,
  hidden,
  children,
}: {
  submitLabel: React.ReactNode;
  submitVariant?: React.ComponentProps<typeof Button>["variant"];
  onSubmit: (values: Record<string, string>) => Promise<string | void>;
  /** Shows a Cancel button, for a form that opened in place of something. */
  onCancel?: () => void;
  /** Keeps what was typed while the page shows something else instead. */
  hidden?: boolean;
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
      setError(NO_CONNECTION);
    } finally {
      setPending(false);
    }
  }

  return (
    // Without JavaScript this must not put a password in the address bar.
    <form
      method="post"
      onSubmit={submit}
      hidden={hidden}
      className="flex flex-col gap-4"
    >
      {error && <Message kind="error">{error}</Message>}
      {children}
      <Button
        type="submit"
        variant={submitVariant}
        disabled={pending}
        // Some labels hold a name or an email address, of any length.
        className="h-auto min-h-8 py-1 wrap-anywhere whitespace-normal"
      >
        {pending ? "One moment…" : submitLabel}
      </Button>
      {onCancel && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </Button>
      )}
    </form>
  );
}
