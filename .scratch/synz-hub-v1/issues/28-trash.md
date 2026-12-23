# 28: Trash

Status: resolved
Slice: 8 Finishing
Blocked by: 27
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can trash and restore Tasks; Admins and Owners can trash and restore Projects, and empty the Trash
- [x] The Trash shows who deleted each item and when it will be gone for good
- [x] Trashing a Project takes its Tasks with it; restoring brings back only those that went with it
- [x] A Task trashed on its own can't be restored while its Project is in the Trash or Archived, and says why
- [x] A restored Task whose Status is gone lands in the first Status of the same Status Category
- [x] Nothing in the Trash appears in lists, boards, search, My Tasks, Progress or the Inbox
- [x] A daily job removes items after 30 days, and can safely run twice
- [x] Permanent deletion asks for confirmation

## Notes

- Keep the Status Category with a trashed Task, since its Status may be deleted meanwhile.
- Task Keys and prefixes stay used after permanent deletion.

## Comments

2026-12-24: Built.
- A trashed Project isn't touched otherwise: its Tasks are left out because their Project is in the Trash. So restoring it can only bring back those that went with it.
- When a Status is deleted, Tasks in the Trash that had it move to another one of its category and remember that category. Everyone else's stay where they are, so a restored Task usually has its old place on the board.
- After 30 days something is out of reach even if the daily job didn't run.
- The job is `/api/jobs/delete-old-trash`, which Vercel calls at 19:00 UTC. It needs no secret, because calling it early does nothing.
- "Empty Trash" stops at the newest item on the screen, so something deleted meanwhile stays.
- Deleting and restoring a Task aren't in its Timeline.
