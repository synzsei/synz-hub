# 15: Assignee, Priority and Due Date

Status: ready-for-agent
Slice: 4 Projects and Tasks
Blocked by: 14
Spec: [spec.md](../spec.md)

## Done when

- [ ] A Task can have one Assignee or none, chosen from current Members
- [ ] Priority is Urgent, High, Medium, Low or None, and starts as None
- [ ] A Due Date is a calendar day and shows the same day in every timezone
- [ ] Overdue uses the viewer's own timezone, and never applies to Done or Canceled Tasks
- [ ] Removing or leaving unassigns open Tasks, records Activity Entries, and says how many beforehand
- [ ] Finished Tasks keep a Former Member as Assignee; reopening one unassigns them
- [ ] Tests cover Overdue for two viewers on either side of midnight
