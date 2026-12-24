# 27: Archive Projects

Status: resolved
Slice: 8 Finishing
Blocked by: 17, 18, 25, 26
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can archive a Project and restore it
- [x] An Archived Project can be opened but nothing in it can be changed, including through the API
- [x] It leaves the sidebar and appears in a separate Archived list
- [x] Its Tasks don't appear in My Tasks and are never Overdue
- [x] Search still finds its contents, labelled as Archived
- [x] Tasks can't be moved into it
- [x] Removing a Member still unassigns their open Tasks in it

## Comments

2026-12-24: Built.
- A Project is archived in its settings, and restored from any of its pages.
- Every change in the data layer checks it under a lock, so nothing slips in while a Project is being archived. That includes Comments.
- "Archived" shows up in the sidebar once there is one.
- Notifications about its Tasks stay in the Inbox.
