# 11: Pages fade in, with gray shapes while they load

Status: resolved
Slice: 5 Pages
Blocked by: 03, 07
Spec: [spec.md](../spec.md)

## What to build

Opening another page leaves the sidebar still while the new page fades in. If it has to load first, gray shapes like that page show instead of "Loading…".

## Done when

- [x] Every page in a Workspace fades in, and the sidebar doesn't fade, move or lose its scroll position
- [x] Home, the board, the list, a Task's page and the other lists each have gray shapes that match their layout, so little moves when the page arrives
- [x] A page that's ready at once never shows gray shapes
- [x] Screen readers hear once that the page is loading, and nothing of the shapes
- [x] The scroll position, the focus and the skip link work as before
- [x] Going to another page before the last one has loaded works
- [x] With less motion, pages change at once and the shapes are still

## Notes

- React's view transitions run on links and the router, but not on the browser's back button. Read the guide on view transitions that comes with the installed Next.js.

## Comments

2026-12-26: Built. `Page` in `src/components/page.tsx` holds everything on a page and fades it in. The gray shapes are in `src/components/page-shapes.tsx`, one for each layout, and each route's `loading.tsx` names its own.

- This doesn't use React's view transitions, although the spec says so. They can't keep the spec's stronger rule that motion never keeps anything from being pressed. Measured in Chromium, with `--motion` at 2 s to see it well:
  - While one runs, a press on anything in the page is lost, and so is what's typed after it. The sidebar can be pressed if it has no name of its own. Skipping the transition on a press comes too late for that press.
  - The next page only shows once the transition has ended: 3.8 s after the click, or 2.8 s with skipping.
  - Even a `ViewTransition` that changes nothing holds pages back. At the usual speed they came about 630 ms after the click instead of about 330 ms.
- So the page fades with a plain change of opacity. It can be used from the moment it's there, and going elsewhere before it has loaded works.
- Shapes fade away below the page that replaces them. That's a copy, because React removes them at once. Without it, every card blinked.
- What remains: the earlier page goes at once and doesn't fade out. After a full load, what the server sent shows without a fade, because it was already seen. Once shapes show, React keeps them for about 300 ms, even if the page is ready sooner. The browser's back button brings back a page that was kept, without shapes.
- The shapes have a Project's page as a board or a list, whichever it opens in. A script in the page's head (`EarlyScript`, which also sets the theme) puts that on `<html>` as `data-view`.
- Home's page is in the folder `(home)`, or its shapes would show for every other page of the Workspace first. The sidebar loads the shapes of a Task's page ahead, once for all Tasks and without any Task. So they show at the click.
- `LoadingStatus` tells screen readers. The pages before signing in and the start page still show "Loading…".
- Also fixed: the background of a choice could stay between two items after leaving the page while it glided. `glide.spec.ts` has a test, which fails without the fix.
- Tests that changed: the one for less motion also watches pages and shapes, which are new, and leaves out what never ends, because shapes breathe until the page is there.
- The board's JavaScript is 448.7 kB with 05, 06, 07, 09 and this. Dragging with 500 Tasks: typical 17 ms, worst 17 to 45 ms (3 runs).
- When a page's layout changes, change its shapes too. `pages.spec.ts` compares where the first card is, no more.
- For 12: any `ViewTransition` on the page has the costs above, also for pages that don't use it, so weigh it against animating a copy as the shapes do. If it's used, name only the card and the title. What has no name can still be pressed if `::view-transition` has `pointer-events: none`, but the next page waits until the transition ends or is skipped.
- For 12: `TaskShapes` shows at the click and is where a card and its title can go. `Page` fades the Task's page in by itself, so that needs a way to leave it out for a card that grows.
- For 13: "the Tasks of a board share a menu that moves them" (`menus.spec.ts`) failed 3 of 25 times here. 08 saw it too, without this ticket. It opens the next menu while the last one still closes, and reads its place before it has moved there. That's likely, but not proven.

2026-12-26, after the review: The pages before signing in and the start page have gray shapes too, as the spec says of every page. Their shapes are simple: one card with as many fields as the page has, or a list. `Loading`, which showed the word, is gone. Only screen readers still hear "Loading…". `pages.spec.ts` has a test.
