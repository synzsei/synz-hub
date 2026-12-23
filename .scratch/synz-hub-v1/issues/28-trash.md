# 28: Trash

Status: ready-for-agent
Slice: 8 Finishing
Blocked by: 27
Spec: [spec.md](../spec.md)

## Done when

- [ ] Any Member can trash and restore Tasks; Admins and Owners can trash and restore Projects, and empty the Trash
- [ ] The Trash shows who deleted each item and when it will be gone for good
- [ ] Trashing a Project takes its Tasks with it; restoring brings back only those that went with it
- [ ] A Task trashed on its own can't be restored while its Project is in the Trash or Archived, and says why
- [ ] A restored Task whose Status is gone lands in the first Status of the same Status Category
- [ ] Nothing in the Trash appears in lists, boards, search, My Tasks, Progress or the Inbox
- [ ] A daily job removes items after 30 days, and can safely run twice
- [ ] Permanent deletion asks for confirmation

## Notes

- Keep the Status Category with a trashed Task, since its Status may be deleted meanwhile.
- Task Keys and prefixes stay used after permanent deletion.
