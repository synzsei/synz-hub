# 13: Create and edit Projects

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 12
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can create a Project with a name, prefix, description and color
- [x] A prefix is suggested from the name, must be 2–5 capital letters, and can't be changed later
- [x] A prefix is unique in its Workspace and is never reused, even after its Project is gone
- [x] New Projects get the five default Statuses from the spec
- [x] The sidebar lists the Workspace's Projects
- [x] Any Member can edit the name, description and color

## Comments

2026-12-24: Built before tickets 11 and 12, so that waiting for the choice of a board doesn't stop the work. It uses today's plain look. Ticket 12 restyles these screens too.
- A Project's page is `/acme/projects/WEB`. That leaves `/acme/WEB-42` for its Tasks.
- `project_prefix` keeps every prefix ever used. Creating a Project reserves its prefix there first, so two requests at once can't both have it.
- A new Workspace-owned table needs "on delete cascade", or the test in `src/server/db/database.db.test.ts` fails.
- `openProject` does for pages what `openWorkspace` does. `requireProject` does it in the data layer.
