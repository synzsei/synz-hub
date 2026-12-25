# 05: Menus and search grow from their button

Status: ready-for-agent
Slice: 2 Gliding, menus and forms
Blocked by: 04
Spec: [spec.md](../spec.md)

## What to build

A menu grows out of the button that opened it, and shrinks back when it closes. Search does the same from its button, and changes height smoothly as results come in. On phones, so does the sidebar's menu.

## Done when

- [ ] Every menu, including "Move to", filters, the theme and the Workspace switcher, grows from its button and shrinks back into it
- [ ] "Move to" and a Task's Status, Assignee and Priority become such menus, on phones too
- [ ] The test with 500 Tasks still passes
- [ ] Search grows from its button into the middle of the screen while the page behind it dims
- [ ] Search changes height smoothly when its results change, and never leaves an empty gap
- [ ] On phones, the sidebar's menu grows from its button and closes after choosing a page
- [ ] Text isn't stretched while something grows
- [ ] Choosing, Escape and clicking outside work at any moment, also before it has finished opening, and the focus returns as before
- [ ] A menu near an edge of the screen stays on the screen
- [ ] With less motion, menus open and close at once

## Notes

- "Move to" and a Task's fields use the browser's own list today. For "Move to" that was on purpose, because a board has one for each Task. So the board shares one menu, which is only made when it opens. The browser tests that choose from these change along.
- The menus for a Status, "Move to" included, show the mark of its Status Category (`StatusMark`), as the filters do since 02.
