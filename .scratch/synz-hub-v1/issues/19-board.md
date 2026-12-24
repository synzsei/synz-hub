# 19: Board with drag and drop

Status: resolved
Slice: 5 Board
Blocked by: 15, 16
Spec: [spec.md](../spec.md)

## Done when

- [x] A Project can be viewed as a board, with one column per Status
- [x] Tasks can be dragged within and between columns, by mouse, touch and keyboard
- [x] Everyone sees the same Board Order after a refresh
- [x] The moved Task appears in place immediately, and returns with a message if saving fails
- [x] Two people moving Tasks at once never lose or duplicate a Task
- [x] Every Task has a "Move to" menu for changing its Status without dragging
- [x] Screen readers announce where a Task was picked up and dropped
- [x] Changing Status by dragging adds an Activity Entry; reordering does not
- [x] Desktop opens to the board and phones to the list; the choice is remembered
- [x] The board stays smooth with 500 Tasks

## Notes

- The browser sends the neighbouring Tasks and the server computes the order.

## Comments

2026-12-24: Built before tickets 11 and 12, so it looks plain. Ticket 12 gives it the chosen look and motion.
- A place is a Status with the Tasks above and below. `src/lib/board.ts` says what that means, for the browser and the server alike, also when someone else moved one of those Tasks meanwhile.
- The mouse and touch go through dnd-kit. The keyboard doesn't, because moving between columns with it needed more control: Space picks up and drops, the arrow keys move, Escape puts back.
- A change carries its own `edits`: what it does to the data that's on the screen. They're shown until the server answers, and are gone by themselves if it refuses. Ticket 20 adds them to the other screens.
- Changes from one browser tab reach the server one at a time, in order.
- The list has the "Move to" menu too. The view chosen last is kept in a cookie, so the server can prepare the right one.
