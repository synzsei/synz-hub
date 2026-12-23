# Synz Hub v1

Status: agreed 2026-12-23

Terms in this spec are used exactly as defined in [GLOSSARY.md](../../GLOSSARY.md). Decisions with lasting consequences are in [docs/adr/](../../docs/adr/).

## Problem

Small teams need one place to organise Projects, see who is doing what, and discuss the work, without the setup and cost of tools built for large companies.

## Solution

A responsive web app for teams of about 2–20 people. Each team has a Workspace containing Projects. Each Project has its own Statuses and Tasks, shown as a list or a board. It is built to production quality, with no billing or plan limits.

## Behavior

### Signing in

- Email and password with verified email, plus Google.
- A User can reset a forgotten password by email.
- A User who signs up without an Invitation is asked to name their first Workspace. Any User can create more.

### Workspaces, Members and Roles

- Nothing in one Workspace is visible, searchable or assignable from another. Someone who isn't a Member gets the same "not found" as for a Workspace that doesn't exist.
- Every Member can see every Project in the Workspace.

| Action | Contributor | Admin | Owner |
|---|---|---|---|
| Create, edit and archive Projects, including Statuses | ✓ | ✓ | ✓ |
| Create, edit, move, trash and restore Tasks | ✓ | ✓ | ✓ |
| Write Comments; edit and delete their own | ✓ | ✓ | ✓ |
| Delete someone else's Comment | | ✓ | ✓ |
| Trash or restore Projects, empty the Trash | | ✓ | ✓ |
| Invite and remove Contributors and Admins, change their Roles | | ✓ | ✓ |
| Manage Owners, delete the Workspace | | | ✓ |

- **Invitations** carry a Role, last 7 days, and can be resent or canceled. Only a User whose verified email matches can accept.
- **Removing a Member** unassigns their open Tasks (Not started or Active). The person removing them first sees how many. Comments, Activity Entries and finished Tasks keep their name.
- **Inviting a Former Member back** restores the same identity, with the Role on the new Invitation. Tasks that were unassigned stay unassigned.
- **Leaving:** any Member can leave, with the same effects as being removed. The only Owner must first make someone else Owner or delete the Workspace.
- **Deleting a Workspace** is permanent, skips the Trash, and requires typing its name.
- **Deleting an account** erases personal details. Work left behind shows "Deleted User". The only Owner of any Workspace is blocked until they hand it over or delete it.

### Projects and Statuses

- A Project has a name, a Task Key prefix, a description and a color. There is no lead or target date.
- New Projects start with these Statuses, in order: Todo (Not started), In Progress (Active), In Review (Active), Done (Done), Canceled (Canceled).
- Statuses can be added, renamed, reordered and deleted. Each Project always keeps at least one Status in each Status Category.
- Deleting a Status that contains Tasks requires choosing which Status they move to.
- Progress is Done Tasks divided by all Tasks except Canceled ones. With 6 Done, 4 open and 2 Canceled, it is 60%.

### Tasks

- A Task has a title, markdown description, Status, Priority (default None), an optional Assignee and an optional Due Date.
- Overdue is judged by the viewer's own timezone.
- **Task Keys:** numbers count up within a Project and are never reused. Moving a Task to another Project gives it a new key; every old key redirects to it.
- **Moving between Projects:** the Task lands in the first Status of the same Status Category.

### List and board

- Both views show the same Tasks. Board columns are the Project's Statuses.
- Board Order is one shared order per Status. Sorting is personal and never changes it.
- While a board is sorted, Tasks can be dragged between columns but not reordered within one.
- Every Task has a "Move to" menu, so dragging is never the only way.
- Phones open to the list.

### Comments, Activity and Notifications

- Comments are flat and written in markdown. The author can edit or delete their own.
- Activity Entries cover changes to a Task's fields, not Board Order.
- The Timeline shows both, oldest first.
- Mentions work in Comments and Task descriptions, for current Members only.
- Notifications are in-app only. A Member is notified when someone else assigns them a Task, mentions them, or comments on a Task assigned to them.

### Search, filters and My Tasks

- `⌘K` (`Ctrl+K` elsewhere) searches Task Keys, titles, descriptions, Comments and Project names in the current Workspace.
- Filters (Status, Assignee, Priority, Due Date) and sorting live in the URL.
- My Tasks lists every Task assigned to the viewer in the Workspace.

### Archive and Trash

- Archived Projects are read-only and hidden from everyday views. Their Tasks are left out of My Tasks and are never Overdue. Search still finds them, labelled as Archived.
- Trash holds deleted Projects and Tasks for 30 days, then they are gone for good. Search never includes it.
- Trashing a Project takes its Tasks with it, and restoring it brings them back. Tasks that were already in the Trash stay there.
- A Task trashed on its own can't be restored while its Project is in the Trash.
- If a restored Task's Status no longer exists, it lands in the first Status of the same Status Category.

### Seeing others' changes

- A User's own changes appear immediately and are undone with a message if saving fails.
- Open pages refresh every 10 seconds while visible, and when they regain focus.
- Edits to different fields both survive. On the same field, the last save wins.

## Technical decisions

**Stack:** Next.js, TypeScript, Tailwind CSS, shadcn/ui, Motion for React, dnd-kit, Lucide React, TanStack Query, Better Auth, Drizzle, Neon Postgres, Resend, Vercel.

**Data layer** ([ADR-0002](../../docs/adr/0002-enforce-workspace-boundary-in-data-layer.md))
- Every function takes the signed-in User and a Workspace, checks membership and Role, and only then queries.
- One permissions module holds the table above. The UI uses it to hide actions; the data layer uses it to enforce them.
- Better Auth decides the shape of its own tables and manages Users and sessions. It is the only other code that touches the database.
- The data layer writes to the Workspace, Member and Invitation tables itself, so that changes that belong together are saved together or not at all. Better Auth saves a new Workspace and its Owner separately, for example.

**API**
- The browser uses Route Handlers for reads and writes, through TanStack Query. No Server Actions.
- Updates send only the fields that changed, which is what lets edits to different fields both survive.

**Auth** ([ADR-0001](../../docs/adr/0001-self-host-better-auth.md))
- Better Auth's organization plugin provides Workspaces, Members and Invitations.
- Its member row is deleted on removal and recreated on return (seen in its source, December 2026). So authors and Assignees are stored as User plus Workspace, never as that row's id.
- Contributor is added as a custom role. The plugin always accepts its own default roles too, so our code must reject any Role other than the three.
- The plugin's own HTTP endpoints would bypass our rules, such as unassigning Tasks on removal. The browser must not be able to call the ones that change Workspaces, Members or Invitations.

**Data model**

| Table | Holds |
|---|---|
| Better Auth tables | Users, sessions, Workspaces, Members, Invitations |
| `project` | Workspace, name, prefix, description, color, last Task number, archived and trashed dates |
| `project_prefix` | Every prefix ever used in a Workspace, so none is reused |
| `status` | Project, name, Status Category, position |
| `task` | Workspace, Project, Status, title, description, Priority, Assignee, Due Date, Board Order, trashed date |
| `task_key` | Every key a Task has had, and which is current |
| `comment` | Task, author, markdown, created and edited dates |
| `activity_entry` | Task, who made the change, field, old and new values |
| `notification` | Recipient, Workspace, Task, reason, read date |

- Due Date is a calendar date with no time. The browser sends its own current date when a query depends on Overdue.
- Board Order is a sortable text key, so moving one Task updates one row. The browser sends the neighbouring Tasks and the server computes the key.
- Mentions and Activity Entries store User ids, not names. When an account is deleted, links to it are cleared and shown as "Deleted User".

**Environments**

| Neon branch | Used by |
|---|---|
| `production` | The live site only |
| `development` | Development on your machine, and Vercel previews |
| Short-lived | Each automated test run on GitHub, deleted afterwards |

- There is no local database. Tests run on your machine use temporary databases on the `development` branch, separate from its data.
- Each database records which environment it belongs to. Migrating, seeding and the health check refuse the wrong one.
- Development uses seeded fake data, never a copy of real Users.
- Production's schema changes only through migrations run at deploy.
- Emails are printed to the terminal or preview logs outside production. Production never prints them, since they contain sign-in links.

## Testing

- **Vitest, against a real Neon branch:** permissions, Workspace boundary, Task Keys, moving, ordering, Status deletion, Trash rules. Every data layer function gets a test that calls it from another Workspace.
- **Playwright:** sign up and create a Workspace; invite and accept; create, edit and move a Task; comment and receive a Notification.
- No tests for purely visual components.
- Type checks, linting and tests run on every pull request.

## Not in v1

Attachments, labels, subtasks, Task dependencies, recurring tasks, time tracking, calendar and timeline views, saved views, email notifications, read-only guests, private Projects, outside integrations, import/export, public API, billing.

Labels come first after v1, then attachments.

## Details filled in while writing

These weren't discussed. Each is a small default that is cheap to change before its ticket starts.

1. A prefix is 2–5 capital letters, suggested from the Project name.
2. New Tasks, and Tasks moved from another Project, go to the bottom of their Status.
3. Someone both mentioned in a Comment and assigned to the Task gets one Notification, not two.
4. An edited Comment is marked "edited". A deleted one disappears without a trace.
5. A finished Task can keep a Former Member as Assignee. Reopening it unassigns them.
6. Tasks can't be moved or restored into an Archived Project until it is restored.
7. A deleted Workspace's link name can be used again.
8. The list view is grouped by Status and follows Board Order unless sorted.
9. Vercel previews share the `development` branch.
10. Admins and Owners can change a Workspace's display name.
11. Deleting an account unassigns all of that User's Tasks, finished ones included.
12. Speed targets: the board stays smooth with 500 Tasks, and search answers in under half a second with 10,000.
