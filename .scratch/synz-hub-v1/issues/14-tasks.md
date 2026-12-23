# 14: Create and edit Tasks

Status: ready-for-agent
Slice: 4 Projects and Tasks
Blocked by: 13
Spec: [spec.md](../spec.md)

A Task from creation to its own page, with a simple list for the Project.

## Done when

- [ ] Any Member can create a Task with a title and optional description
- [ ] Each Task gets the next Task Key in its Project; two people creating at once never get the same one
- [ ] `/acme/WEB-42` opens the Task
- [ ] Title, markdown description and Status can be edited, and descriptions have a preview
- [ ] Markdown can't be used to run scripts on someone else's page
- [ ] The Project's list groups Tasks by Status in Board Order; new Tasks go to the bottom
- [ ] Every field change saves an Activity Entry with it, or neither is saved
- [ ] Updates send only changed fields, so edits to different fields both survive

## Notes

- Activity Entries are recorded from this ticket so no history is lost. They are first shown in ticket 21.
- Board Order is stored now; dragging arrives in ticket 19.
