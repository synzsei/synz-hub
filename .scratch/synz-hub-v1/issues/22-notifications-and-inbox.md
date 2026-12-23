# 22: Notifications and Inbox

Status: resolved
Slice: 6 Collaboration
Blocked by: 21
Spec: [spec.md](../spec.md)

## Done when

- [x] A Member is notified when someone else assigns them a Task or comments on one assigned to them
- [x] Nobody is notified about their own actions
- [x] The Inbox shows an unread count, and Notifications can be marked read one at a time or all together
- [x] Opening a Notification goes to the Task and marks it read
- [x] Each Workspace has its own Inbox
- [x] Removed Members get no new Notifications

## Comments

2026-12-24: Built.
- A Notification is saved together with what caused it, so neither exists alone.
- Opening one goes straight to its Comment. Deleting that Comment takes its Notifications along.
- "Mark all as read" stops at the newest one on the screen, so one that arrives meanwhile stays unread.
- The Inbox shows the newest 200.
- Creating a Task can't assign it yet, so only assigning it later notifies someone.
