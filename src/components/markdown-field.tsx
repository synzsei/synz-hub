"use client";

import { useState } from "react";

import { TextAreaField } from "@/components/form";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";

/** A field for markdown, with a preview of how it will look. */
export function MarkdownField({
  label,
  name,
  maxLength,
  defaultValue = "",
}: {
  label: string;
  name: string;
  maxLength: number;
  defaultValue?: string;
}) {
  const [text, setText] = useState(defaultValue);
  const [isPreview, setIsPreview] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      {/* Only hidden, so the form still sends it from the preview. */}
      <div hidden={isPreview}>
        <TextAreaField
          label={label}
          name={name}
          maxLength={maxLength}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {isPreview && (
        <section
          aria-label={`${label} preview`}
          className="min-h-20 rounded-lg border border-dashed px-2.5 py-1.5"
        >
          {text.trim() ? (
            <Markdown>{text}</Markdown>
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
        You can use markdown.
      </div>
    </div>
  );
}
