import { useState } from "react";

/**
 * For a form that's always open, about something others can change too. The
 * fields start with `before` and follow the newest data until someone edits
 * one. From then on they stay as they are, so nothing is overwritten.
 *
 * Give the fields `key`, so they start again when `before` changes. Call `edit`
 * on their first change and `finish` once it's saved.
 */
export function useDraft<Values extends Record<string, string>>(
  newest: Values,
) {
  const [start, setStart] = useState<Values>();
  const before = start ?? newest;
  return {
    before,
    key: JSON.stringify(before),
    edit: () => setStart((start) => start ?? newest),
    finish: () => setStart(undefined),
  };
}
