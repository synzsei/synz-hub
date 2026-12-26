# 04: Glide wherever something is chosen

Status: resolved
Slice: 2 Gliding, menus and forms
Blocked by: 03
Spec: [spec.md](../spec.md)

## What to build

The same gliding background appears wherever people choose between items: board or list, the items of a menu, search results, suggestions for a Mention, and the rows of lists.

## Done when

- [x] The switch between board and list glides
- [x] Menus, search results and Mention suggestions have one background that follows the mouse and the arrow keys
- [x] By keyboard it moves about twice as fast, and holding an arrow key never makes it fall behind
- [x] A fainter background follows the mouse over the rows of the list, My Tasks, the Inbox, Members and the Trash
- [x] Focus stays as visible as before, and what's chosen is announced as before
- [x] With less motion, everything changes at once

## Comments

2026-12-26: Built. `Glide` and `GlideItem` from ticket 03 now do this everywhere, and `/docs/components` shows the new kinds.

- In a menu, search and suggestions, an item gets `isPointed`: whether the mouse or the arrow keys are at it. There's only one background then, in the stronger gray. In search and suggestions, moving the mouse now also moves what Enter opens.
- Keys take half the time. While a key is held, the background doesn't glide but is where the keys are at once, because keys repeat faster than anything can glide.
- Lists are made of `Row`s in `Rows`, so all of them have the fainter background: also Projects, Statuses, Invitations and the list of Workspaces. In the list of a Project, each Status has its own, because a background can't be seen between two panels.
- An item listens to the browser for the mouse and not to React, which counts a dialog that a row opens as a part of the row. The row would have stayed gray after the dialog closes.
- Next.js keeps a page that someone leaves, with its state. A row forgets the mouse then, or it would still be gray on the way back.
- For 05: the background of a menu measures itself within the menu. A menu that grows by `scale` would make it measure wrongly while it grows.
- Colors in the form of a Project keep their own look. They weren't in this ticket.
