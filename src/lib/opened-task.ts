/*
 * What's known of a Task's card between opening it and coming back, so that it
 * can grow into the Task's page and that can shrink into it again.
 */

import type { TaskSummary } from "@/server/data/tasks";

/** A card or a page's card, as it was when someone pressed a link on it. */
export type Seen = {
  box: DOMRect;
  radius: string;
  title: { text: string; box: DOMRect; size: number; isOneLine: boolean };
  /** Looks the same anywhere, but isn't on the page yet. */
  copy: HTMLElement;
};

type Opened = {
  /** The address of the Task, and of the page that it was opened from, with filters. */
  task: string;
  from: string;
  shown: TaskSummary;
  card: Seen;
  /** How far the page and the board were scrolled, and how wide the page was. */
  scrolled: number;
  sideways: number;
  width: number;
};

type Return = {
  /** The address of the page that someone goes back to. */
  to: string;
  opened: Opened;
  /** Where the Task's card should be, compared to where it was. */
  place: "same" | "other" | "hidden";
  /** The card of the Task's page. */
  page?: Seen;
};

let lastOpened: Opened | undefined;
/** Whether the page that's being opened is the one of that Task. */
let isOpening = false;
let returning: Return | undefined;

/** The part of a card that has the Task's title, and nothing else. */
export const titleIn = (card: Element) =>
  card.querySelector<HTMLElement>("[data-title]");

/** Whether text has one line, and is all there. */
export const isOneLine = (text: HTMLElement) =>
  text.offsetHeight < 1.5 * parseFloat(getComputedStyle(text).lineHeight) &&
  text.scrollWidth <= text.clientWidth;

/** Notes how a card looks now. */
export function see(card: HTMLElement): Seen | undefined {
  const title = titleIn(card);
  if (!title) return;
  const box = card.getBoundingClientRect();
  const { padding, borderRadius } = getComputedStyle(card);
  const copy = card.cloneNode(true) as HTMLElement;
  copy.inert = true;
  Object.assign(copy.style, {
    position: "absolute",
    margin: "0",
    // Or its title would be cut off while it glides in from outside.
    contentVisibility: "visible",
    // Its list gives it these.
    padding,
    listStyle: "none",
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  return {
    box,
    radius: borderRadius,
    title: {
      text: title.textContent,
      box: title.getBoundingClientRect(),
      size: parseFloat(getComputedStyle(title).fontSize),
      isOneLine: isOneLine(title),
    },
    copy,
  };
}

/** Call this when someone follows a link to a Task on a card. */
export function noteCard(link: HTMLAnchorElement, shown: TaskSummary) {
  const card = see(link.closest("li")!);
  if (!card) return;
  lastOpened = {
    task: link.pathname,
    from: location.pathname + location.search,
    shown,
    card,
    scrolled: scrollY,
    sideways: link.closest("[data-sideways]")?.scrollLeft ?? 0,
    width: innerWidth,
  };
  isOpening = true;
}

/**
 * Keeps the address of the page that the Task which shows was opened from, and
 * returns it, unless that wasn't from a card. It's kept in the Task's entry in
 * the browser's history, so it's still known after loading the page again, or
 * going back to it.
 */
export function keepWayBack(): string | undefined {
  if (cardToGrow()) {
    history.replaceState(
      { ...history.state, openedFrom: lastOpened!.from },
      "",
    );
  }
  return history.state?.openedFrom;
}

/**
 * Call this when someone follows the link from a Task's page to its Project.
 * `placeOf` says where the Task is now. Every page loads this file, so the rules
 * for that aren't in it.
 */
export function noteReturn(
  link: HTMLAnchorElement,
  placeOf: (shown: TaskSummary, params: URLSearchParams) => Return["place"],
) {
  if (
    lastOpened?.task !== location.pathname ||
    lastOpened.from !== link.pathname + link.search
  ) {
    return;
  }
  returning = {
    to: link.pathname,
    opened: lastOpened,
    place:
      lastOpened.width === innerWidth
        ? placeOf(lastOpened.shown, new URLSearchParams(link.search))
        : "hidden",
    page: see(link.closest<HTMLElement>('[data-slot="card"]')!),
  };
}

/** The card that the page which shows now was opened from, if it's a Task's. */
export const cardToGrow = () =>
  isOpening && lastOpened?.task === location.pathname
    ? lastOpened.card
    : undefined;

/** How someone comes back to the page that shows now, if they do. */
export const returnToHere = () =>
  returning?.to === location.pathname ? returning : undefined;

/**
 * Scrolls a Project's page to where it was when someone opened the Task they come
 * back from: a new page starts at its top. `tasks` holds its Tasks, and is what
 * scrolls sideways. Returns the Task if its card has another place since, and
 * where that was on the screen.
 */
export function restorePlace(tasks: HTMLElement) {
  const back = returnToHere();
  if (!back) return;
  const { opened, place } = back;
  const from = opened.card.box;
  const before = scrollY;
  scrollTo(0, opened.scrolled);
  tasks.scrollLeft = opened.sideways;
  const card = place === "same" && cardOf(opened.task);
  if (card) {
    // Others may have changed what's around it.
    const { x, y } = card.getBoundingClientRect();
    scrollBy(0, y - from.y);
    tasks.scrollLeft += x - from.x;
  }
  // What fades away below the page stays where it is on the screen.
  const leaving = document.querySelector<HTMLElement>(
    '[data-slot="leaving-shapes"]',
  );
  if (leaving) leaving.style.marginTop = `${scrollY - before}px`;
  return place === "other" ? { task: opened.task, from } : undefined;
}

/**
 * A Task's card on the page. Next.js keeps others, but hidden, and copies are
 * inert.
 */
export const cardOf = (task: string) =>
  [
    ...document.querySelectorAll(
      `li a[href="${CSS.escape(task)}"]:not([inert] *)`,
    ),
  ]
    .find((link) => link.checkVisibility())
    ?.closest("li");

/** Forgets that someone was on their way to a Task or back: they're there. */
export function forgetJourney() {
  isOpening = false;
  returning = undefined;
}

/** Forgets it if it's another page that loads now. */
export function forgetOtherJourney() {
  if (!cardToGrow()) isOpening = false;
  if (!returnToHere()) returning = undefined;
}
