# 08: Home makes an entrance

Status: resolved
Slice: 3 Home
Blocked by: 03, 07
Spec: [spec.md](../spec.md)

## What to build

The first time Home opens, its cards rise in one after the other, numbers count up and bars fill. Coming back to Home later just shows it.

## Done when

- [x] The entrance plays once after the app is loaded, and not on coming back to Home or when data refreshes
- [x] It takes about a second at most, and every link works from the start
- [x] Screen readers hear the final numbers only
- [x] If Home isn't the first page opened, the entrance plays the first time it is
- [x] With less motion, Home simply appears

## Comments

2026-12-26: Built. `Entrance` in `src/components/entrance.tsx` holds Home's cards and decides whether there is one. What moves is CSS, in `globals.css`.

- It's CSS so that it starts with the first paint, before React runs, and follows the setting for less motion by itself. With Motion, the cards would have been hidden until then, or shown and hidden again.
- "Once" is until the app is loaded again, whichever Workspace is opened. Leaving Home in the middle of it ends it too.
- Each card takes 700 ms and starts 70 ms after the last, with the prototype's spring. Measured in a browser: 0.91 s altogether. Numbers and bars take as long as their card, but don't go too far first.
- The Overdue number only comes with the day, so it starts to count when React runs: 50 ms after the rest here, and later on a slow connection. If that's after the entrance is over, the number simply shows.
- `EntranceNumber` keeps the final number as its text. What counts is painted over it and has no text for screen readers, which was checked in Chromium's accessibility tree. Browsers that don't know this way of painting show no number until it's final.
- `ProjectProgress` and `StatusCategories` are part of the entrance only within `Entrance`. Elsewhere they show as before, so there's nothing new on `/docs/components`.
- Without Projects, the card to create the first one makes the entrance.
- The test of Home with the viewer's day now waits until the entrance is over before it measures the cards.
- For 11: Home's cards move by themselves, so the page can fade in around them. Gray shapes don't use up the entrance, because it only starts when the cards are there. They belong outside `Entrance`, which waits until everything in it is still.
- For tests: `settle` waits until the entrance is over.
- For 13: "the Tasks of a board share a menu that moves them" (`menus.spec.ts`) failed once in the full run here and passed when tried again. It measures the menu right after the window became as narrow as a phone. Nothing of this ticket is on the board.
