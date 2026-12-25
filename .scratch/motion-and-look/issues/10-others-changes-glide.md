# 10: Other people's changes glide into place

Status: ready-for-agent
Slice: 4 Board
Blocked by: 09
Spec: [spec.md](../spec.md)

## What to build

When someone else moves, creates or finishes a Task, it glides to its new place, appears or leaves, instead of jumping. While someone drags or types, such changes wait. Switching between board and list and changing filters move Tasks the same way.

## Done when

- [ ] On the board, the list, My Tasks and the Inbox, items glide to their new place, and new and removed ones fade
- [ ] Changes that arrive while a Task is held, by mouse, touch or keyboard, show right after it's dropped or put back
- [ ] Changes that arrive while someone types wait until the field loses focus, its form is sent, or 5 seconds pass without a key
- [ ] If the held Task or its Status is deleted meanwhile, the board does what it does now
- [ ] The viewer's own changes never wait
- [ ] Switching between board and list moves Tasks to their new place while they fade. If that feels too busy in the real app, a plain fade replaces it
- [ ] Changing a filter or the sort closes the gaps smoothly
- [ ] The refresh test covers a change that arrives during a drag
- [ ] The test with 500 Tasks still passes
