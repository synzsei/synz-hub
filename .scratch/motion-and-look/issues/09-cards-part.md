# 09: Cards part while a Task is dragged

Status: ready-for-agent
Slice: 4 Board
Blocked by: 03
Spec: [spec.md](../spec.md)

## What to build

While a Task is dragged, the cards around it part to show where it would land. On letting go it glides there, or back if it's put back or the change is refused. Moving by keyboard or with "Move to" shows the same motion.

## Done when

- [ ] Cards part where the Task would land, in its own column and in others, and close up where it left
- [ ] Dropping, putting back with Escape, and a refused change all glide
- [ ] Moving by keyboard and with "Move to" glides too, and keeps the focus and announcements as they are
- [ ] While the board is sorted, the Task shows where the sort puts it, as it does now
- [ ] The columns' counts and the Project's Progress follow
- [ ] Only cards on or near the screen are measured and moved
- [ ] The test with 500 Tasks passes with its present limits, and its numbers from before and after are noted under Comments
- [ ] If it can't pass, the line stays, only the drop is animated, and the reason is noted under Comments
- [ ] With less motion, cards change place at once

## Notes

- This reverses a decision in ticket 12 of Synz Hub v1, where measuring all 500 cards was too slow.
