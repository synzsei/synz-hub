# 14: Create and edit Tasks

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 13
Spec: [spec.md](../spec.md)

A Task from creation to its own page, with a simple list for the Project.

## Done when

- [x] Any Member can create a Task with a title and optional description
- [x] Each Task gets the next Task Key in its Project; two people creating at once never get the same one
- [x] `/acme/WEB-42` opens the Task
- [x] Title, markdown description and Status can be edited, and descriptions have a preview
- [x] Markdown can't be used to run scripts on someone else's page
- [x] The Project's list groups Tasks by Status in Board Order; new Tasks go to the bottom
- [x] Every field change saves an Activity Entry with it, or neither is saved
- [x] Updates send only changed fields, so edits to different fields both survive

## Notes

- Activity Entries are recorded from this ticket so no history is lost. They are first shown in ticket 21.
- Board Order is stored now; dragging arrives in ticket 19.

## Comments

2026-12-24: Built.
- Changes to a Task go through `changeTask`. It locks the Project, so Board Order and Task Keys never clash, and saves the Activity Entries in the same transaction. Tickets 15 to 19 use it too.
- Creating a Task also saves an Activity Entry, because otherwise nobody could later see who did. A changed description saves one without the text.
- Board Order is a text key from the `fractional-indexing` package. It's compared as plain bytes, with `collate "C"`, because databases sort text differently.
- `react-markdown` shows markdown. HTML in it is shown as text, and pictures become links, since loading one would tell its owner who reads the Task. A test tries a list of attacks.
- Lists and Tasks are read through `useLive`, with the first version passed by the page in `<LiveData>`. Any change loads them again. Ticket 20 adds the 10-second refresh and instant edits there.
- The seed data has a Project now, in Workspaces seeded from now on.
