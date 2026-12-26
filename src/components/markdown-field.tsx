"use client";

import { type KeyboardEvent, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { TextAreaField } from "@/components/form";
import { Glide, GlideItem } from "@/components/glide";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { popup } from "@/components/ui/popup";
import {
  fits,
  labelsFor,
  toReadable,
  toSaved,
  typedMention,
} from "@/lib/mentions";
import { DELETED_USER } from "@/lib/task-rules";
import { useMembers } from "@/lib/use-members";
import { cn } from "@/lib/utils";
import type { Person } from "@/server/data/membership";

const NOBODY: Person[] = [];
const SUGGESTIONS = 6;

/**
 * A field for markdown, with a preview of how it will look. Typing "@" suggests
 * Members to mention. The form gets the text with their ids.
 */
export function MarkdownField({
  linkName,
  label,
  name,
  maxLength,
  autoFocus,
  defaultValue = "",
  mentions = NOBODY,
}: {
  linkName: string;
  label: string;
  name: string;
  maxLength: number;
  autoFocus?: boolean;
  defaultValue?: string;
  /** Those mentioned in the default value. */
  mentions?: Person[];
}) {
  const members = useMembers(linkName);
  const [start] = useState(() =>
    toReadable(
      defaultValue,
      (id) =>
        mentions.find(({ userId }) => userId === id)?.name ?? DELETED_USER,
    ),
  );
  const [text, setText] = useState(start.text);
  const [isPreview, setIsPreview] = useState(false);
  const labels = useMemo(
    () => labelsFor(members, start.labels),
    [members, start],
  );
  const saved = toSaved(text, labels);
  const suggestions = useSuggestions(text, setText, [...labels.keys()]);

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={saved} />
      <div hidden={isPreview} className="relative">
        <TextAreaField
          label={label}
          maxLength={maxLength}
          autoFocus={autoFocus}
          value={text}
          {...suggestions.field}
        />
        {suggestions.list}
      </div>
      {isPreview && (
        <section
          aria-label={`${label} preview`}
          className="min-h-20 rounded-md border border-dashed border-input px-2.5 py-1.5"
        >
          {text.trim() ? (
            <Markdown people={[...members, ...mentions]}>{saved}</Markdown>
          ) : (
            <p className="text-muted-foreground">Nothing to preview.</p>
          )}
        </section>
      )}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={isPreview}
          onClick={() => setIsPreview(!isPreview)}
        >
          {isPreview ? "Keep writing" : "Preview"}
        </Button>
        You can use markdown, and @ to mention someone.
      </div>
    </div>
  );
}

/** Suggests how to complete a Mention that's being typed in a text area. */
function useSuggestions(
  text: string,
  setText: (text: string) => void,
  labels: string[],
) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [chosen, setChosen] = useState(0);
  /** Where the "@" is whose suggestions were closed with Escape. */
  const [closedAt, setClosedAt] = useState<number>();
  const listId = useId();

  const typed = cursor === null ? null : typedMention(text, cursor);
  const matches =
    typed && typed.start !== closedAt
      ? labels
          .filter((label) => fits(label, typed.query))
          .sort((a, b) => a.localeCompare(b))
          .slice(0, SUGGESTIONS)
      : [];
  const active = Math.min(chosen, matches.length - 1);

  function insert(label: string) {
    const before = `${text.slice(0, typed!.start)}@${label} `;
    // At once, because the next key has to go after the name.
    flushSync(() => {
      setText(before + text.slice(cursor!).replace(/^ /, ""));
      setCursor(null);
    });
    area.current?.focus();
    area.current?.setSelectionRange(before.length, before.length);
  }

  function onKeyDown(event: KeyboardEvent) {
    // While Enter confirms a word in Japanese, for example, it's not for us.
    if (matches.length === 0 || event.nativeEvent.isComposing) return;
    const step = (by: number) =>
      setChosen((active + by + matches.length) % matches.length);
    const actions: Record<string, () => void> = {
      ArrowDown: () => step(1),
      ArrowUp: () => step(-1),
      Enter: () => insert(matches[active]),
      Tab: () => insert(matches[active]),
      Escape: () => setClosedAt(typed!.start),
    };
    if (!actions[event.key] || event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    actions[event.key]();
  }

  const field: React.ComponentProps<"textarea"> = {
    ref: area,
    autoComplete: "off",
    "aria-autocomplete": "list",
    "aria-controls": matches.length > 0 ? listId : undefined,
    "aria-activedescendant":
      matches.length > 0 ? `${listId}-${active}` : undefined,
    onChange: (event) => {
      setText(event.target.value);
      setCursor(event.target.selectionStart);
      setChosen(0);
      if (
        typedMention(event.target.value, event.target.selectionStart)?.start !==
        closedAt
      ) {
        setClosedAt(undefined);
      }
    },
    onSelect: (event) => {
      const { selectionStart, selectionEnd } = event.currentTarget;
      setCursor(selectionStart === selectionEnd ? selectionStart : null);
    },
    onBlur: () => setCursor(null),
    onKeyDown,
  };

  const list = (
    <>
      <p role="status" className="sr-only">
        {matches.length > 0 &&
          `${matches.length} ${matches.length === 1 ? "Member" : "Members"} to mention. Use the arrow keys and Enter.`}
      </p>
      {matches.length > 0 && (
        <Glide
          render={
            <ul id={listId} role="listbox" aria-label="Members to mention" />
          }
          className={cn(
            popup,
            "absolute top-full left-0 z-40 mt-1 w-full max-w-72 p-1.5",
          )}
        >
          {matches.map((label, i) => (
            <GlideItem
              key={label}
              isPointed={i === active}
              render={
                <li
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onPointerMove={() => setChosen(i)}
                  // Before the text area loses focus, which would close the list.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    insert(label);
                  }}
                />
              }
              className="cursor-pointer px-2.5 py-1.5"
            >
              <span className="block truncate">{label}</span>
            </GlideItem>
          ))}
        </Glide>
      )}
    </>
  );

  return { field, list };
}
