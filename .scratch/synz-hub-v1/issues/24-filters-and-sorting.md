# 24: Filters and sorting

Status: resolved
Slice: 7 Finding things
Blocked by: 20
Spec: [spec.md](../spec.md)

## Done when

- [x] The list and board can be filtered by Status, Assignee, Priority and Due Date, including Overdue and unassigned
- [x] Tasks can be sorted by Priority, Due Date, and date created or updated
- [x] Filters and sorting live in the URL, so a copied link opens the same view
- [x] Switching between list and board keeps them
- [x] While sorted, Tasks can be dragged between columns but not reordered, and the board says why
- [x] Sorting never changes Board Order
- [x] Reordering while filtered keeps hidden Tasks in a sensible place
- [x] An invalid filter in a URL is ignored instead of breaking the page

## Comments

2026-12-24: Built.
- `src/lib/task-filters.ts` does the reading, filtering and sorting, in the browser. The board already has all of a Project's Tasks.
- A Status is named in the address, since names are unique in a Project. After a rename an old link ignores it. An Assignee is a User id.
- The list is sorted within each Status, like the board.
- A Task that's dropped on a filtered board goes right next to the one above it that's shown. Hidden ones stay where they are.
- Whether a Task is Overdue depends on the viewer's own day.
- The link doesn't say whether it's the board or the list, because that's a choice per device.
