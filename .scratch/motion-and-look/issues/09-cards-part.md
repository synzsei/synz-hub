# 09: Cards part while a Task is dragged

Status: resolved
Slice: 4 Board
Blocked by: 03
Spec: [spec.md](../spec.md)

## What to build

While a Task is dragged, the cards around it part to show where it would land. On letting go it glides there, or back if it's put back or the change is refused. Moving by keyboard or with "Move to" shows the same motion.

## Done when

- [x] Cards part where the Task would land, in its own column and in others, and close up where it left
- [x] Dropping, putting back with Escape, and a refused change all glide
- [x] Moving by keyboard and with "Move to" glides too, and keeps the focus and announcements as they are
- [x] While the board is sorted, the Task shows where the sort puts it, as it does now
- [x] The columns' counts and the Project's Progress follow
- [x] Only cards on or near the screen are measured and moved
- [x] The test with 500 Tasks passes with its present limits, and its numbers from before and after are noted under Comments
- [ ] If it can't pass, the line stays, only the drop is animated, and the reason is noted under Comments
- [x] With less motion, cards change place at once

## Notes

- This reverses a decision in ticket 12 of Synz Hub v1, where measuring all 500 cards was too slow.

## Comments

2026-12-26: Built. A Task that's dragged leaves a gap of its own height where it would land, and the cards around it glide aside. The violet line is gone. The test with 500 Tasks passes, so the point about keeping the line doesn't apply.

- The test with 500 Tasks, in frames of the same drag: before, typical 17 ms and worst 58 to 72 ms (3 runs). After, typical 17 ms and worst 50 to 67 ms (10 runs). Together with 05, 06 and 07, typical 17 ms and worst 17 ms, once 33 ms (5 runs). 17 ms is as fast as the screen draws.
- `GlideToPlace` does the gliding, for whatever moves a card: the mouse, keys, "Move to", a refusal or a refresh. It looks where cards are right before a change and right after, and lets each glide from the one to the other. It only measures cards within 200 pixels of the screen, and the one that was moved last. `/docs/components` shows it.
- Motion's own `layout` isn't used, because it measures every card whenever one changes. The browser does the moving, with the same spring and time as everything else (`glideTiming`).
- What's let go is the card itself, which glides on from under the pointer. Before, a copy glided there and kept the card, and what it lay on, from being pressed until it had landed.
- Where a Task lands depends on where cards belong, not on where they're drawn while they glide. Otherwise the gap would jump to and fro under a pointer that's still.
- Two faults showed up on boards that are longer than the screen, and are gone. After the page had scrolled during a drag, the Task landed as much too low as the page had scrolled. And one that was moved with a key held down could leave the screen.
- Browser tests that measure a card and then press there have to wait until it's still, with `settle` from the fixtures. Dragging on the board and the test of the shared menu do. A new test sees that Tasks glide in every way of moving and don't with less motion.
- For 10: render `GlideToPlace` in the component whose data changes, and give each item `data-glides` with its key. A list of items has to be `relative`. An item that's new, or was far from the screen, is in its place at once, so that's where to let it fade. For moving Tasks between the board and the list, one holder has to be around both. Then there should be only one `GlideToPlace` for it, or both would move the same cards.
- For 10: others' moves already glide on the board, because it doesn't matter who made a change. What's missing there is waiting while a Task is held.
- For 12: while a card glides it has a `transform` from `element.animate`, and nothing stays behind on it. `getBoundingClientRect` gives where it's drawn.

2026-12-26, later: Fixed a card that was grabbed while it was still gliding. It landed right, but what's lifted showed at the card's final place, about 500 pixels from the pointer in the new browser test. dnd-kit measures a card where it belongs, not where it's drawn, and `GlideToPlace` takes the glide away for a moment just when dnd-kit measures. The board now notes where a card is drawn when it's pressed, and lifts it from there. That's also right when it glides on before the drag starts.

2026-12-26, after the review: The focus and the news weren't kept in two cases, though the box about them is ticked. Both are fixed, with tests in `task-board.test.tsx`.

- Someone else moves the Task that's held by keyboard, and then it's put back or dropped where it was. The old Status was announced and the focus was gone. Now the board says where the Task is and the focus stays on it. So "Put back" also counts the Tasks that show right after, and one test expects "1 of 2" where it said "1 of 1".
- After "Move to" a Status that a filter hides, the focus jumped to the Task when it showed up again, however much later. It no longer does. Older than this spec.
