# 21: Comments and Timeline

Status: resolved
Slice: 6 Collaboration
Blocked by: 15, 20
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can write a markdown Comment with a preview
- [x] Authors can edit and delete their own; Admins and Owners can delete anyone's
- [x] Edited Comments are marked "edited"; deleted ones disappear
- [x] The Timeline shows Comments and Activity Entries together, oldest first
- [x] Activity Entries read as sentences, such as "Dana moved this from Todo to Done"
- [x] Former Members' names still show
- [x] Activity Entries can't be edited or deleted by anyone

## Comments

2026-12-24: Built.
- `listTimeline` reads both kinds together. Nothing in the data layer or the API can change an Activity Entry.
- A new Comment is shown right away. The form keeps its text until it's saved.
- A Comment has at most 10,000 characters.
- Times are shown where the viewer is.
