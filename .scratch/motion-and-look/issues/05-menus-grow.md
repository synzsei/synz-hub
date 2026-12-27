# 05: Menus and search grow from their button

Status: resolved
Slice: 2 Gliding, menus and forms
Blocked by: 04
Spec: [spec.md](../spec.md)

## What to build

A menu grows out of the button that opened it, and shrinks back when it closes. Search does the same from its button, and changes height smoothly as results come in. On phones, so does the sidebar's menu.

## Done when

- [x] Every menu, including "Move to", filters, the theme and the Workspace switcher, grows from its button and shrinks back into it
- [x] "Move to" and a Task's Status, Assignee and Priority become such menus, on phones too
- [x] The test with 500 Tasks still passes
- [x] Search grows from its button into the middle of the screen while the page behind it dims
- [x] Search changes height smoothly when its results change, and never leaves an empty gap
- [x] On phones, the sidebar's menu grows from its button and closes after choosing a page
- [x] Text isn't stretched while something grows
- [x] Choosing, Escape and clicking outside work at any moment, also before it has finished opening, and the focus returns as before
- [x] A menu near an edge of the screen stays on the screen
- [x] With less motion, menus open and close at once

## Notes

- "Move to" and a Task's fields use the browser's own list today. For "Move to" that was on purpose, because a board has one for each Task. So the board shares one menu, which is only made when it opens. The browser tests that choose from these change along.
- The menus for a Status, "Move to" included, show the mark of its Status Category (`StatusMark`), as the filters do since 02.

## Comments

2026-12-26: Built. `Growing` is what opens above the page: menus, search and the sidebar's menu on phones. `/docs/components` shows the new field with a menu (`MenuField`) and "Move to".

- Only the surface behind a menu changes size, from the box of its button to its own. What's on it stays in its place at its full size and is uncovered, so text isn't stretched, and the backgrounds from 04 measure right. It's hidden with a mask and not clipped, because what's clipped can't be pressed. So an item can be chosen from the first frame.
- One number in CSS, `--grown`, runs from 0 to 1 and decides all four sides. It's a transition on the menu itself, which Base UI waits for before it removes the menu, and it turns back halfway when a menu is closed early.
- The focus goes back at once on closing, instead of after the menu is gone. After ⌘K that's to whatever had it.
- `MoveToMenu` holds the one menu of a board or list, and `MoveToButton` opens it for a Task. A button has the same `id` in every column, so the focus finds it after a move. A menu remembers where its button was, in case the card has gone to another column by the time it closes.
- For 09: pressing the button of "Move to" doesn't reach the card, so it can't start a drag. The board gives back the focus to the card's `button` now, instead of its `select`. Cards don't get `statuses` and `onMove` anymore.
- For 06: Status, Assignee and Priority are `MenuField`s, and `SelectField` lost its `mark`. Search follows the height of its results with a hook of its own, `useSmoothHeight`. While it gets lower, the earlier results stay behind the new ones, or there would be a gap.
- For 07: the links of the sidebar are in `SidebarLinks`, which the sidebar and the menu on phones share. On phones it now lies over the page instead of pushing it down, and Escape and pressing outside close it.
- Questions that ask to confirm still appear at once. They weren't in this ticket.
- With 500 Tasks, dragging takes 17 ms for a typical frame, as before, and 17 to 32 ms for the worst in three runs. The board's page loads 6 kB more JavaScript (435.7 kB, was 429.5 kB).
- The tests that chose from the browser's own lists now choose from menus. The one for a Task in an Archived Project expects its fields to be disabled buttons. The one for less motion also watches a menu and search.
