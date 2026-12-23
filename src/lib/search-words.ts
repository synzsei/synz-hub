// The database splits text into words by itself, but keeps things like
// "example.com/plan" whole. So that "plan" finds it, both the stored text and
// the search are first split at these characters.

export const SEPARATORS = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";

/** The words that someone searches for, in small letters. */
export function searchWords(query: string): string[] {
  const text = Array.from(query.toLowerCase(), (character) =>
    SEPARATORS.includes(character) ? " " : character,
  ).join("");
  // Anything else that isn't a letter or number has no meaning to a search.
  return [...new Set(text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])].slice(0, 10);
}

/** A piece of text, and whether it's what someone searched for. */
export type Piece = { text: string; isMatch: boolean };

const wordStart = (words: string[], flags: string) =>
  // They're only letters and numbers, so nothing needs escaping.
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(${words.join("|")})`, flags);

/** Whether every word starts some word of the text. */
export const hasAllWords = (text: string, words: string[]): boolean =>
  words.every((word) => wordStart([word], "iu").test(text));

/** A short part of a text around the first match, with the matches marked. */
export function excerpt(text: string, words: string[], length = 120): Piece[] {
  const line = text.replace(/\s+/g, " ").trim();
  const at = Math.max(0, line.search(wordStart(words, "iu")));
  // Start at a word a bit before the match, unless that's nearly the start.
  const start = at < 40 ? 0 : line.lastIndexOf(" ", at - 25) + 1;
  const end = start + length;
  const part =
    (start > 0 ? "…" : "") +
    line.slice(start, end) +
    (end < line.length ? "…" : "");
  return part
    .split(
      wordStart(
        [...words].sort((a, b) => b.length - a.length),
        "giu",
      ),
    )
    .map((text, i) => ({ text, isMatch: i % 2 === 1 }))
    .filter(({ text }) => text !== "");
}
