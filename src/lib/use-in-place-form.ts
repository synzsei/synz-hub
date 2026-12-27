import { useState } from "react";

/**
 * For a form that opens in place of what it edits, with `InPlace`. While it's
 * being saved, the page already shows the new version. If that fails, the form
 * comes back with everything that was typed.
 */
export function useInPlaceForm() {
  const [state, setState] = useState<"closed" | "open" | "saving">("closed");

  return {
    isOpen: state === "open",
    /** The form has to be kept, because it may have to come back. */
    isSaving: state === "saving",
    open: () => setState((state) => (state === "closed" ? "open" : state)),
    close: () => setState("closed"),
    /** Waits for a change, and passes on its message if it's refused. */
    save: async (change: Promise<string | undefined>) => {
      setState("saving");
      const problem = await change;
      setState(problem ? "open" : "closed");
      return problem;
    },
  };
}
