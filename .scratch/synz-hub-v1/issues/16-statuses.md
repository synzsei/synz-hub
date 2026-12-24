# 16: Manage Statuses

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 14
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can add, rename and reorder a Project's Statuses
- [x] The last Status in a Status Category can't be deleted, or moved to another category
- [x] Deleting a Status that contains Tasks requires choosing which Status they move to
- [x] Moved Tasks keep their relative order and go to the bottom of the new Status
- [x] Each moved Task gets an Activity Entry
- [x] Nothing is lost if someone adds a Task to a Status while it is being deleted

## Comments

2026-12-24: Built.
- It's on the Project's settings page. Statuses are moved with buttons, which also works by keyboard. Ticket 12 or 19 can add dragging.
- A new Status goes after the last one in its category. Two Statuses in a Project can't have the same name, and there can be at most 20.
- A Status's category can be changed, unless it's the last one there. If that makes finished Tasks open again, Former Members are unassigned from them, like when a single Task is reopened.
- Changes to Statuses and Tasks take turns per Project: see `lockProject` in `src/server/data/task-changes.ts`. That file holds what both are made of.
