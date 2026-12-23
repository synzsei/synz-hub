/**
 * Sends a change to the server. Returns nothing if it worked, or the message
 * to show if it was refused.
 */
export async function sendChange(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  fields?: object,
): Promise<string | undefined> {
  const response = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(fields ?? {}),
  });
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  return body?.message ?? "Something went wrong. Please try again.";
}
