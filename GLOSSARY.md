# Synz Hub

A project management app where small teams organise their work into projects and track each task from start to finish.

## Language

### People and access

**Workspace**:
The space a team shares, and the hard boundary for its data: everything in it is invisible and unusable from any other **Workspace**.
_Avoid_: Organization, team, account, tenant

**User**:
A person who can log in. A **User** can belong to several **Workspaces**.
_Avoid_: Account, person

**Member**:
One **User**'s membership in one **Workspace**. A **User** in three **Workspaces** is three **Members**.
_Avoid_: User (when speaking about someone inside a **Workspace**), teammate, participant

**Former Member**:
A **Member** who has been removed from the **Workspace** but is still named on the **Comments** and **Activity Entries** they left behind. Inviting the same **User** back makes them the same **Member** again.
_Avoid_: Deleted User (that is someone whose whole account is gone), inactive member

**Deleted User**:
The name shown in place of a **User** who has deleted their account, on everything they left behind. Unlike a **Former Member**, they can't be recognised or brought back.
_Avoid_: Former Member, anonymous

**Role**:
What a **Member** is allowed to do in the **Workspace**: **Owner**, **Admin** or **Contributor**. Each **Member** has exactly one.
_Avoid_: Permission level, access level

**Owner**:
The **Role** with full control, including deleting the **Workspace**. Every **Workspace** has at least one.
_Avoid_: Creator, super admin

**Admin**:
The **Role** that manages **Members**, **Invitations** and all **Projects**.
_Avoid_: Manager, moderator

**Contributor**:
The **Role** for everyday work: creating and editing **Projects** and **Tasks**.
_Avoid_: Member (as the name of a **Role**), editor

**Invitation**:
An offer to join a **Workspace** with a given **Role**, addressed to one email and usable for 7 days, only by the **User** who has verified that email.
_Avoid_: Invite link, request

### Work

**Project**:
A named body of work in exactly one **Workspace**, with its own **Tasks** and **Statuses**.
_Avoid_: Board, list, space

**Progress**:
The share of a **Project**'s **Tasks** that are Done, leaving Canceled ones out of the count.
_Avoid_: Completion, velocity

**Task**:
A single piece of work, belonging to exactly one **Project** at a time.
_Avoid_: Issue, ticket, card, item

**Assignee**:
The one **Member** responsible for a **Task**. A **Task** has one or none.
_Avoid_: Owner, responsible

**Status**:
A named step in a **Project**'s workflow, defined and ordered by that **Project**. Every **Task** is in exactly one.
_Avoid_: Column, state, stage

**Status Category**:
The fixed meaning behind a **Status**: Not started, Active, Done or Canceled.
_Avoid_: Status type, status group

**Task Key**:
The short readable name of a **Task**, made from its **Project**'s permanent prefix and a number, such as `WEB-42`. A **Task** that changes **Project** gets a new one, and the old one still leads to it.
_Avoid_: Task ID, ticket number, slug

**Priority**:
How pressing a **Task** is, from a list that is the same everywhere: Urgent, High, Medium, Low or None.
_Avoid_: Severity, importance

**Due Date**:
The calendar day a **Task** should be finished by, with no time of day.
_Avoid_: Deadline

**Overdue**:
Said of a **Task** whose **Due Date** has ended where the viewer is, and whose **Status Category** is neither Done nor Canceled. **Tasks** in an **Archived** **Project** are never **Overdue**.
_Avoid_: Late, expired

**Board Order**:
The hand-arranged order of **Tasks** within a **Status**, shared by every **Member**. Sorting a view is personal and never changes it.
_Avoid_: Position, rank, sort order

### History

**Comment**:
A message a **Member** writes on a **Task**.
_Avoid_: Note, reply, message

**Activity Entry**:
A permanent, automatic record of one change to a **Task**, naming the **Member** who made it.
_Avoid_: Event, log, audit entry

**Timeline**:
A **Task**'s **Comments** and **Activity Entries** shown together in the order they happened.
_Avoid_: Feed, history

### Staying informed

**Mention**:
A **Member** named with `@` in a **Comment** or a **Task**'s description, to draw their attention.
_Avoid_: Tag, ping

**Notification**:
A notice to one **Member** that someone else assigned them a **Task**, wrote a **Mention** of them, or left a **Comment** on a **Task** they are the **Assignee** of.
_Avoid_: Alert, message

**Inbox**:
A **Member**'s own list of **Notifications** in one **Workspace**.
_Avoid_: Feed, notification center

**Home**:
The first page of a **Workspace**: the open and **Overdue** **Tasks** of the **Member** looking at it, how the **Workspace**'s **Tasks** are spread over the **Status Categories**, and each **Project**'s **Progress**.
_Avoid_: Dashboard, overview, start page

**My Tasks**:
Every **Task** in a **Workspace** whose **Assignee** is the **Member** looking at it, except those in **Archived** **Projects**.
_Avoid_: Inbox, dashboard

### Putting work away

**Archived**:
Said of a **Project** that is read-only and hidden from everyday views until someone restores it.
_Avoid_: Closed, inactive, deleted

**Trash**:
Where deleted **Projects** and **Tasks** stay for 30 days, restorable, before they are gone for good. A **Project** takes its **Tasks** with it. Work that was simply dropped belongs in a Canceled **Status** instead.
_Avoid_: Archive, bin
