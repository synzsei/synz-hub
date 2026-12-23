# 17: Move a Task to another Project

Status: ready-for-agent
Slice: 4 Projects and Tasks
Blocked by: 15, 16
Spec: [spec.md](../spec.md)

## Done when

- [ ] Any Member can move a Task to another Project in the same Workspace
- [ ] It gets a new Task Key, and every old key redirects to it, even after several moves
- [ ] Moving it back gives it another new key; old numbers are never reused
- [ ] It lands at the bottom of the first Status in the same Status Category
- [ ] Assignee, Priority, Due Date and history come with it
- [ ] A Task can't be moved to another Workspace
