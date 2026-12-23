# 19: Board with drag and drop

Status: ready-for-agent
Slice: 5 Board
Blocked by: 15, 16
Spec: [spec.md](../spec.md)

## Done when

- [ ] A Project can be viewed as a board, with one column per Status
- [ ] Tasks can be dragged within and between columns, by mouse, touch and keyboard
- [ ] Everyone sees the same Board Order after a refresh
- [ ] The moved Task appears in place immediately, and returns with a message if saving fails
- [ ] Two people moving Tasks at once never lose or duplicate a Task
- [ ] Every Task has a "Move to" menu for changing its Status without dragging
- [ ] Screen readers announce where a Task was picked up and dropped
- [ ] Changing Status by dragging adds an Activity Entry; reordering does not
- [ ] Desktop opens to the board and phones to the list; the choice is remembered
- [ ] The board stays smooth with 500 Tasks

## Notes

- The browser sends the neighbouring Tasks and the server computes the order.
