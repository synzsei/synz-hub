"use client";

import { useId, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { InPlace } from "@/components/in-place";
import { NO_CONNECTION } from "@/lib/use-change";
import { cn } from "@/lib/utils";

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
      <Textarea id={id} rows={4} {...props} />
    </Field>
  );
}

/** A choice from a short list. Its children are the options. */
export function SelectField({
  label,
  mark,
  ...props
}: React.ComponentProps<"select"> & {
  label: string;
  name: string;
  /** Goes before the chosen option, such as its color. */
  mark?: React.ReactNode;
}) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        {mark && (
          <span className="pointer-events-none absolute inset-y-0 left-2.5 grid place-items-center">
            {mark}
          </span>
        )}
        <Select id={id} className={mark ? "pl-6.5" : undefined} {...props} />
      </div>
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
      {children}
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
  isRow,
  children,
}: {
  submitLabel: React.ReactNode;
  submitVariant?: React.ComponentProps<typeof Button>["variant"];
  onSubmit: (values: Record<string, string>) => Promise<string | void>;
  /** Shows a Cancel button, for a form that opened in place of something. */
  onCancel?: () => void;
  /** Puts everything beside each other, for a small form above a list. */
  isRow?: boolean;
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

  const content = (
    <>
      {children}
      <div className="flex flex-wrap gap-2 in-data-narrow:*:grow">
        <Button type="submit" variant={submitVariant} disabled={pending}>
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
      </div>
    </>
  );

  return (
    // Without JavaScript this must not put a password in the address bar.
    <form
      method="post"
      onSubmit={submit}
      className={cn(
        "flex flex-col",
        isRow ? "max-w-3xl gap-2" : "max-w-xl gap-4",
      )}
    >
      <InPlace>{error && <Message kind="error">{error}</Message>}</InPlace>
      {isRow ? (
        <div className="flex flex-wrap items-center gap-2">{content}</div>
      ) : (
        content
      )}
    </form>
  );
}
