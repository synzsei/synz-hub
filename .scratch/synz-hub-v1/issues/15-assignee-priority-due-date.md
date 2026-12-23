# 15: Assignee, Priority and Due Date

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 14
Spec: [spec.md](../spec.md)

## Done when

- [x] A Task can have one Assignee or none, chosen from current Members
- [x] Priority is Urgent, High, Medium, Low or None, and starts as None
- [x] A Due Date is a calendar day and shows the same day in every timezone
- [x] Overdue uses the viewer's own timezone, and never applies to Done or Canceled Tasks
- [x] Removing or leaving unassigns open Tasks, records Activity Entries, and says how many beforehand
- [x] Finished Tasks keep a Former Member as Assignee; reopening one unassigns them
- [x] Tests cover Overdue for two viewers on either side of midnight

## Comments

2026-12-24: Built.
- `removeMember` deletes the membership first and then unassigns. Giving someone an open Task holds on to their membership with `keepMember` until it's saved. So whichever comes first, nobody who's gone keeps an open Task.
- Activity Entries keep an Assignee by User id, and `listActivity` looks up the names.
- Days are text such as 2027-01-05 everywhere: see `src/lib/days.ts`. Overdue is worked out in the browser with `useToday`, since only the browser knows the viewer's timezone. The server never says a Task is Overdue.
- Due Dates start in the year 2000, because a browser reports years such as 0202 while someone types 2027.
