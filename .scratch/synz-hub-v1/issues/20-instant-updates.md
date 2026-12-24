# 20: Instant updates and refresh

Status: resolved
Slice: 5 Board
Blocked by: 19
Spec: [spec.md](../spec.md)

Apply the same behavior to every screen, not just the board.

## Done when

- [x] Every edit appears immediately, and is undone with a message if saving fails
- [x] Open pages refresh every 10 seconds while visible and when they regain focus, and stop while hidden
- [x] A refresh never interrupts a drag or overwrites text someone is typing
- [x] Someone else's change appears within about 10 seconds
- [x] Losing the connection shows a message, and recovers by itself

## Comments

2026-12-24: Built.
- Everything a Workspace's screens show goes through `useLive`, by API address. The page gives it the first version, and it's read again every 10 seconds and after every change.
- A change says what it does to that data (its `edits`), and is shown on top of it until the server answers. So a refresh in between can't undo it on the screen, and a refusal only undoes that one change.
- Creating something waits for the server, because a Task doesn't have its key before that. The form keeps what was typed until then.
- If saving a title, description or Status fails, its form comes back with what was typed.
- A form that's always open follows other people's changes until someone types in it. It then only sends the fields they changed.
- If a page's data is gone, the server decides where to go. A removed Member goes home within about 10 seconds.
- Closing the tab while a change is still being saved makes the browser ask first.
