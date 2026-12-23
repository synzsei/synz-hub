# 17: Move a Task to another Project

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 15, 16
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can move a Task to another Project in the same Workspace
- [x] It gets a new Task Key, and every old key redirects to it, even after several moves
- [x] Moving it back gives it another new key; old numbers are never reused
- [x] It lands at the bottom of the first Status in the same Status Category
- [x] Assignee, Priority, Due Date and history come with it
- [x] A Task can't be moved to another Workspace

## Comments

2026-12-24: Built.
- `moveTask` locks both Projects, always in the same order, so two moves in opposite directions can't block each other.
- The Activity Entry is about "project" and keeps both Task Keys. If the Status has another name in the new Project, that's a second entry.
- Any key a Task has had works everywhere: in addresses, and in every function that takes a key.
