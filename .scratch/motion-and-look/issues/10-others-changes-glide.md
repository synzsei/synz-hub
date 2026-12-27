# 10: Other people's changes glide into place

Status: resolved
Slice: 4 Board
Blocked by: 09
Spec: [spec.md](../spec.md)

## What to build

When someone else moves, creates or finishes a Task, it glides to its new place, appears or leaves, instead of jumping. While someone drags or types, such changes wait. Switching between board and list and changing filters move Tasks the same way.

## Done when

- [x] On the board, the list, My Tasks and the Inbox, items glide to their new place, and new and removed ones fade
- [x] Changes that arrive while a Task is held, by mouse, touch or keyboard, show right after it's dropped or put back
- [x] Changes that arrive while someone types wait until the field loses focus, its form is sent, or 5 seconds pass without a key
- [x] If the held Task or its Status is deleted meanwhile, the board does what it does now
- [x] The viewer's own changes never wait
- [x] Switching between board and list moves Tasks to their new place while they fade. If that feels too busy in the real app, a plain fade replaces it
- [x] Changing a filter or the sort closes the gaps smoothly
- [x] The refresh test covers a change that arrives during a drag
- [x] The test with 500 Tasks still passes

## Comments

2026-12-26: Built. Two parts: what waits is in `src/lib/use-waiting.ts` and `useShown` in `src/lib/use-change.ts`, and what glides is `GlideToPlace` from 09, which now does this for every list.

- **Waiting.** The newest data is always loaded and kept. `useLive` only shows it later, so nothing is asked for again. This goes for everything on the page that uses `useLive`, not only the board.
- Someone's own change shows at once. If it can only be seen in the newest data, such as a new Task, others' changes come along with it.
- A Task held by keyboard is put back when the focus goes elsewhere. Otherwise others' changes would wait for as long as nobody comes back to it. Switching to another window doesn't count.
- What listens for typing does so on `window`, after React. Before React, the page was drawn again too early and the first key was undone.
- **Gliding.** Rows and cards have `data-glides`, and what holds them gets a `GlideToPlace`. New ones fade in, and those that are gone fade out as a copy that can't be used, in half the time. In the list, the parts for each Status glide too. The board's columns don't: with a filter on Status, that was too busy.
- From board to list and back, Tasks glide while the new view fades in. It didn't look too busy, so the plain fade wasn't needed.
- In My Tasks, a Task that no longer fits the filters now fades out once its fields are closed, which 06 had left open.
- Only cards from the 20th in a column on are left out while they're off the screen. The others had a wrong height for a moment, and moved by a few pixels, also with less motion.
- **Also fixed: a key could be lost right after a drop.** This came from dnd-kit and not from the waiting. For 50 ms after a drag it goes on undoing every selection, which takes the caret from a field that already has the focus. Pressing a key right after a drop lost it in 4 of 90 tries, in none of 90 without a drag, and in none of 360 with the fix. `board.spec.ts` has a test that always failed before.
- With 12: a Task was opened, also while it glided, and gone back from while someone else moved it and others, on the board and in the list. The page shrinks to where the card was, and the card glides on from there.
- Tests that changed: the one in `task-board.test.tsx` that expected others' changes to show while a Task is held now expects them to wait, as this ticket says. `refresh.spec.ts` covers a drag and typing, and `changes.spec.ts` is new. Holding by touch was only tried out in a browser and has no test.
- Dragging with 500 Tasks: typical and worst 17 ms (4 runs). The board's JavaScript is 450.4 kB, and was 448.8 kB.
- Left as it was: if the Status that a Task held by keyboard is going to is deleted, its card can't be seen until something else is picked up.

2026-12-26, after the review: Three faults in the waiting, each with a test that failed before.

- What waited showed as soon as a mouse press took the focus from the field, so the button could move away before it was let go, and the press was lost. Now it waits until the press is over, or 5 seconds at most.
- Enter or Escape in search counted as typing for 5 more seconds, though the field was gone.
- A page that Next.js had kept showed what it had when it was left, for as long as others' changes had to wait. It now starts with the newest.

Holding by touch has a test since ticket 13.
