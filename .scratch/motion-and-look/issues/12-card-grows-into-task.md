# 12: A Task's card grows into its page

Status: resolved
Slice: 5 Pages
Blocked by: 09, 11
Spec: [spec.md](../spec.md)

## What to build

Opening a Task from the board or a list makes its card grow into the Task's page, with the title gliding along. Following the link back to the Project shrinks it into its card again.

## Done when

- [x] From the board, the list, My Tasks and Home, the card or row grows into the page and its title glides to its heading
- [x] Following the link back to the Project shrinks the page into the card, if that is on the screen, and the board is scrolled where it was
- [x] It works when the Task's page still has to load, or else the page fades in like any other
- [x] Opening in a new tab, by keyboard and from search works as before
- [x] Opening a Task isn't slower than before, and the board doesn't load every Task's page ahead
- [x] With less motion, the page changes at once

## Notes

- The morph only plays if the page, or a stand-in with the same name, shows at the click. Links to Tasks aren't loaded ahead today, on purpose. Gray shapes that carry the card and its title, which the board already knows, may be the way.

## Comments

2026-12-26: Built. A Task's card grows into its page from the board, the list, My Tasks and Home, and the page shrinks into its card on the way back to the Project. `TaskLink`, in `src/components/task/growing-task.tsx`, is the link that does it. What's known of the card meanwhile is in `src/lib/opened-task.ts`.

- As the User decided on 2026-12-26, this does without React's view transitions, and the spec now says so. A copy of the card fades away on a surface that grows, while its title glides to where the heading will be.
- All of it is among the gray shapes, never above a page that's there. So the page can be used from the moment it arrives, also while the card still grows, and the shapes and the copies go when someone goes elsewhere.
- While a Task loads, its shapes show its title. That's also so with less motion, where nothing moves.
- Opening isn't slower. From the click to the page, half of 12 tries took less than 331 ms, and 327 ms before this ticket. The shapes show after about 15 ms, as before. The board still loads no Task ahead.
- When a title breaks into lines in another way than the heading does, the two fade into each other while they glide. Otherwise words would jump from line to line.
- The page only fades in like any other in these cases:
  - Opening: from search or the Inbox, because there's no card. Also when the shapes haven't loaded yet, right after the app has.
  - Going back: when the Task was opened from anywhere but its Project's board or list, because nothing says where its card is before the page is there. Also when its Status has changed since, the window is wider or narrower, its title is being edited, or the board was filtered. The link leads to all Tasks, so a filtered board isn't the same place.
  - The browser's own back button, as the spec accepts.
- The card shrinks at the click, to where it was when it was opened. The board then scrolls back so that the card is there. If someone else has moved it meanwhile, it shows in its new place once the board is there.
- Also fixed: shapes that were replaced by those of another page faded away too low, because the next ones were already above them.
- Dragging with 500 Tasks: typical 17 ms, worst 17 to 33 ms (3 runs). The board's JavaScript is 448.8 kB, and was 448.7 kB.
- For 10: a card or row has to stay an `li` with its `TaskLink`, and `data-title` has to be on what holds the title and nothing else. The board's `data-sideways` marks what scrolls sideways.
- For 13: `growing-task.spec.ts` covers this. `slowDown` and `setMotion` moved from `pages.spec.ts` to the fixtures.

2026-12-26, later: Going back to the Project now keeps its filters and sort, as the User decided, so what's above about a filtered board no longer goes. The page shrinks into its card or row there too. It still only fades in if the Task no longer fits the filters, or if its change gives it another place in the sort. That and the test are in ticket 13. `TaskLink` takes the `task` instead of its `statusId`.

2026-12-26, after the review: The second box was ticked too early. After its Status or the sorted field had changed, the page only faded in, although the card could be on the screen. Now the page shrinks into its card wherever that is, on the board and in the list.

- Where the card is now can only be measured once the Project's page is there. So at the click the page shrinks to where the card was, and the card goes on from there to its new place. If the Project takes a while, it stays there until then.
- The board is also scrolled sideways to where it was, which it wasn't after such a change.
- The page still only fades in if the Task no longer fits the filters, if the window has another width, and in the other cases above that have no card to go back to.
- `growing-task.spec.ts` no longer expects that nothing shrinks after such a change. It has new tests for the board, also when the browser has forgotten its Tasks, for the list and for a sort.
- Names in `opened-task.ts` that were too alike have changed, such as `openFrom` to `noteCard`.
