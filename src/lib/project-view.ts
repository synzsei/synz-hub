export const projectViews = ["board", "list"] as const;
export type ProjectView = (typeof projectViews)[number];

/** Where the browser remembers which view someone chose last. */
export const PROJECT_VIEW_COOKIE = "project-view";

/**
 * Which view of a Project to open: the one chosen last on this device, or else
 * the list on phones and the board everywhere else.
 */
export function projectView(
  chosen: string | undefined,
  userAgent: string | null,
): ProjectView {
  const known = projectViews.find((view) => view === chosen);
  return known ?? (/Mobi/i.test(userAgent ?? "") ? "list" : "board");
}

export function rememberProjectView(view: ProjectView) {
  const year = 365 * 24 * 60 * 60;
  document.cookie = `${PROJECT_VIEW_COOKIE}=${view}; path=/; max-age=${year}; samesite=lax`;
  showProjectView(view);
}

/** Has the shapes of a Project that's loading look like the view it will open. */
function showProjectView(view: ProjectView) {
  document.documentElement.dataset.view = view;
}

export function applyProjectView() {
  const chosen = document.cookie.match(`${PROJECT_VIEW_COOKIE}=(\\w+)`)?.[1];
  showProjectView(projectView(chosen, navigator.userAgent));
}

/**
 * Does the same as `applyProjectView`, but while the browser is still reading
 * the page, because the shapes come before React.
 */
export const projectViewScript = `document.documentElement.dataset.view=(document.cookie.match(/${PROJECT_VIEW_COOKIE}=(board|list)/)||[])[1]||(/Mobi/i.test(navigator.userAgent)?"list":"board")`;
