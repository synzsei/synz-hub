# 20: Instant updates and refresh

Status: ready-for-agent
Slice: 5 Board
Blocked by: 19
Spec: [spec.md](../spec.md)

Apply the same behavior to every screen, not just the board.

## Done when

- [ ] Every edit appears immediately, and is undone with a message if saving fails
- [ ] Open pages refresh every 10 seconds while visible and when they regain focus, and stop while hidden
- [ ] A refresh never interrupts a drag or overwrites text someone is typing
- [ ] Someone else's change appears within about 10 seconds
- [ ] Losing the connection shows a message, and recovers by itself
