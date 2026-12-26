"use client";

import { useLayoutEffect } from "react";

import { applyProjectView, projectViewScript } from "@/lib/project-view";
import { searchShortcutScript } from "@/lib/search-shortcut";
import { applyTheme, themeScript } from "@/lib/theme";

/**
 * Goes in the document's head, to show the chosen Theme and the right shapes of
 * a Project from the start, and to notice the shortcut for search.
 */
export function EarlyScript() {
  // When React draws the whole document again, it drops the script's attributes.
  useLayoutEffect(() => {
    applyTheme();
    applyProjectView();
  }, []);

  return (
    <script
      // Only the server's one runs, and React warns about any other.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{
        __html: `${themeScript};${projectViewScript};${searchShortcutScript}`,
      }}
    />
  );
}
