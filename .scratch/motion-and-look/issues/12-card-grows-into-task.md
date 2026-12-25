# 12: A Task's card grows into its page

Status: ready-for-agent
Slice: 5 Pages
Blocked by: 09, 11
Spec: [spec.md](../spec.md)

## What to build

Opening a Task from the board or a list makes its card grow into the Task's page, with the title gliding along. Following the link back to the Project shrinks it into its card again.

## Done when

- [ ] From the board, the list, My Tasks and Home, the card or row grows into the page and its title glides to its heading
- [ ] Following the link back to the Project shrinks the page into the card, if that is on the screen, and the board is scrolled where it was
- [ ] It works when the Task's page still has to load, or else the page fades in like any other
- [ ] Opening in a new tab, by keyboard and from search works as before
- [ ] Opening a Task isn't slower than before, and the board doesn't load every Task's page ahead
- [ ] With less motion, the page changes at once

## Notes

- The morph only plays if the page, or a stand-in with the same name, shows at the click. Links to Tasks aren't loaded ahead today, on purpose. Gray shapes that carry the card and its title, which the board already knows, may be the way.
