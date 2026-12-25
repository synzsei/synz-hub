# 07: Home

Status: ready-for-agent
Slice: 3 Home
Blocked by: 02
Spec: [spec.md](../spec.md)

## What to build

A Workspace's first page becomes Home, and comes first in the sidebar. It shows the Member's Overdue Tasks, their open Tasks with the next five, the Workspace's Tasks by Status Category, and each Project's Progress. A Workspace without Projects invites people to create the first one.

## Done when

- [ ] Home is at the top of the sidebar, and its heading and title say Home
- [ ] The Overdue card shows how many the Member has and since when, and opens My Tasks filtered to Overdue. Without any, it's a quiet card that says so
- [ ] The open Tasks card shows how many there are and the next five by Due Date, each leading to its Task
- [ ] The Status Category card shows a bar in parts with each name and number, also as text for screen readers. It doesn't lead anywhere
- [ ] Each Project shows its Progress and leads to its Tasks
- [ ] Trashed Tasks and Archived Projects are left out everywhere
- [ ] Overdue follows the viewer's own day, and nothing on the page jumps when the browser works it out
- [ ] Without Projects, only the card to create the first one shows
- [ ] Home refreshes like every other page
- [ ] The data tests cover the counts per Status Category, including from another Workspace
- [ ] The accessibility test covers Home, empty and full, on a phone and a computer

## Notes

- The server already counts Tasks per Status Category to work out Progress.
