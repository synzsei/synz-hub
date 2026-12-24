/** What's wrong with a short line of text, such as a name, or null if fine. */
export function textProblem(
  text: string,
  field: string,
  thing: string,
  maxLength: number,
): string | null {
  // Some characters take up no space, so look for one that can be seen.
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(text)) {
    return `Enter a ${field} for the ${thing}.`;
  }
  if (text.trim().length > maxLength) {
    return `Use at most ${maxLength} characters for the ${field}.`;
  }
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(text)) {
    return `The ${field} contains invalid characters.`;
  }
  return null;
}
