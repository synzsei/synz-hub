// Shared by the server and the forms, so they always agree.
export const COMMENT_MAX_LENGTH = 10_000;

export function commentProblem(text: string): string | null {
  if (!text.trim()) return "Write something first.";
  return text.length > COMMENT_MAX_LENGTH
    ? `Use at most ${COMMENT_MAX_LENGTH.toLocaleString("en")} characters for a Comment.`
    : null;
}
