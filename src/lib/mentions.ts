// In saved text a Mention is the User's id, as in "@{…}", so that it always
// shows their current name. In a form it's their name, as in "@Dana Reyes".

const MENTION =
  /@\{([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\}/g;

/** The ids of the Users mentioned in a saved text, each once. */
export function mentionedIn(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(MENTION), ([, id]) => id))];
}

/** Splits a saved text into plain parts and the ids of those mentioned. */
export function splitMentions(
  text: string,
): ({ text: string } | { userId: string })[] {
  return text
    .split(MENTION)
    .map((part, i) => (i % 2 ? { userId: part } : { text: part }))
    .filter((part) => !("text" in part) || part.text !== "");
}

/** What a form writes after the "@", and whom that means. */
export type Labels = Map<string, string>;

/** Turns a saved text into one to edit. */
export function toReadable(
  text: string,
  nameOf: (userId: string) => string,
): { text: string; labels: Labels } {
  const labels: Labels = new Map();
  const labelById = new Map<string, string>();
  for (const id of mentionedIn(text)) {
    const name = nameOf(id);
    let label = name;
    // Two people with the same name must stay two people.
    for (let i = 2; labels.has(label); i++) label = `${name} (${i})`;
    labels.set(label, id);
    labelById.set(id, label);
  }
  return {
    text: text.replace(MENTION, (_, id) => `@${labelById.get(id)}`),
    labels,
  };
}

/**
 * How to mention each Member: by name, or with their email if someone else has
 * the same name. `known` are the labels that the text already uses.
 */
export function labelsFor(
  members: { userId: string; name: string; email: string }[],
  known: Labels,
): Labels {
  const count = new Map<string, number>();
  for (const { name } of members) count.set(name, (count.get(name) ?? 0) + 1);
  const labels = new Map(known);
  const labeled = new Set(known.values());
  for (const { userId, name, email } of members) {
    if (labeled.has(userId)) continue;
    const isUnique = count.get(name) === 1 && !labels.has(name);
    labels.set(isUnique ? name : `${name} (${email})`, userId);
  }
  return labels;
}

/** Turns an edited text into one to save. */
export function toSaved(text: string, labels: Labels): string {
  if (labels.size === 0) return text;
  // The longest first, so "@Ann Lee" isn't taken for "@Ann".
  const choices = [...labels.keys()]
    .sort((a, b) => b.length - a.length)
    .map((label) => label.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"));
  return text.replace(
    // Not in the middle of a word, such as an email address.
    new RegExp(
      `(?<![\\p{L}\\p{N}])@(${choices.join("|")})(?![\\p{L}\\p{N}])`,
      "gu",
    ),
    (_, label) => `@{${labels.get(label)}}`,
  );
}

/** The start of a Mention that's being typed right before the cursor. */
export function typedMention(
  text: string,
  cursor: number,
): { start: number; query: string } | null {
  const match = /(?<![\p{L}\p{N}])@([^@\n]{0,40})$/u.exec(
    text.slice(0, cursor),
  );
  return match && { start: match.index, query: match[1].toLowerCase() };
}

/** Whether a name fits what someone typed: from the start of any of its words. */
export const fits = (label: string, query: string): boolean =>
  ` ${label.toLowerCase()}`.includes(` ${query}`);
