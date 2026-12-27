# 06: Forms and values change smoothly

Status: resolved
Slice: 2 Gliding, menus and forms
Blocked by: 03
Spec: [spec.md](../spec.md)

## What to build

Forms that open in place of something do so smoothly, and what's below makes room. Numbers and bars that change do so visibly.

## Done when

- [x] Editing a title, a description, a Comment and a Status opens and closes smoothly, and so do a Task's fields in My Tasks
- [x] The field can be typed in right away, before the form has finished opening
- [x] If saving fails, the form comes back with what was typed, as it does now
- [x] Messages appear and leave without making the page jump
- [x] Progress bars glide to their new value, and unread counts roll to theirs
- [x] Marking all Notifications as read clears them one after the other, in under half a second altogether
- [x] With less motion, everything changes at once

## Comments

2026-12-26: Built. `InPlace` shows one thing instead of another, or instead of nothing, and `Count` is a number that rolls. `/docs/components` shows both, under Forms and messages and under Tasks and Projects.

- A form has its full size from the start and appears as far as there's room, so it can be used at once. What it replaces fades out on top of it, and can't be pressed or read out any more.
- What's below moves by a margin that shrinks to nothing, not by a height that's set. So a form can still grow while it opens, for example when a message appears in it.
- All messages of a form, a list or a page use `InPlace` too. A message keeps its last text while it leaves. The messages about the connection don't, because they float and never moved the page.
- So do adding and deleting a Status, moving a Task to another Project, the description of a new Task, the line with a Task's Due Date, and how many Tasks fit the filters.
- New: the cursor is now also in the field after pressing Edit for a description, a Comment or a Status, and after adding a description or a Status. Before, only the title did that. Otherwise nobody could type right away. In My Tasks nothing gets the cursor, because there are several fields.
- A form that's canceled and opened again starts anew, even while it's still closing. One that's being saved is kept, and comes back if that fails.
- 14 Notifications that were marked as read together were clear after 460 ms. The first eight start one after the other and the rest with the ninth. Beneath that the data changes at once.
- On a phone, a Notification can lose a line when its button is gone, because its title then has more room. That was so before, and isn't smooth.
- In My Tasks, a Task that no longer fits the filters still leaves at once when it's closed.
- For 05: a menu in a form that's leaving is `inert` with the rest of it.
- For 07: the bar in `ProjectProgress` glides by itself. It doesn't fill up when it first appears.
- For 08: `Count` rolls when its number changes, not when it first appears.
- For tests: what's fading away is still on the page for a moment. `field` in `e2e/fixtures.ts` leaves it out.
- For 13: `search.spec.ts` sometimes fails because it presses Ctrl+K before React listens for it, about 190 ms after the button shows. That gap is the same without this ticket. It failed in 1 of 30 runs with the ticket and in 0 of 30 without.

2026-12-26, after the review: "It can be used at once" was only true for typing. The lower part of a form that opened couldn't be pressed until there was room for it, and the press hit what's below. Now it can: while something opens, a mask hides the rest of it, which still takes presses. `in-place.spec.ts` has a test. Only while something larger leaves is the rest cut off for presses too, so that it isn't in the way.
