import { useMutation } from "@tanstack/react-query";

/**
 * Returns a function that sends changed fields to the server. It resolves to
 * nothing if that worked, or to the message to show if it was refused.
 */
export function useChange(method: "POST" | "PATCH", path: string) {
  return useMutation({
    // Without a connection, fail right away instead of waiting for one.
    networkMode: "always",
    mutationFn: async (fields: object): Promise<string | undefined> => {
      const response = await fetch(path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (response.ok) return;
      const body = await response.json().catch(() => null);
      return body?.message ?? "Something went wrong. Please try again.";
    },
  }).mutateAsync;
}
