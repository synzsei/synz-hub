# 07: Home

Status: resolved
Slice: 3 Home
Blocked by: 02
Spec: [spec.md](../spec.md)

## What to build

A Workspace's first page becomes Home, and comes first in the sidebar. It shows the Member's Overdue Tasks, their open Tasks with the next five, the Workspace's Tasks by Status Category, and each Project's Progress. A Workspace without Projects invites people to create the first one.

## Done when

- [x] Home is at the top of the sidebar, and its heading and title say Home
- [x] The Overdue card shows how many the Member has and since when, and opens My Tasks filtered to Overdue. Without any, it's a quiet card that says so
- [x] The open Tasks card shows how many there are and the next five by Due Date, each leading to its Task
- [x] The Status Category card shows a bar in parts with each name and number, also as text for screen readers. It doesn't lead anywhere
- [x] Each Project shows its Progress and leads to its Tasks
- [x] Trashed Tasks and Archived Projects are left out everywhere
- [x] Overdue follows the viewer's own day, and nothing on the page jumps when the browser works it out
- [x] Without Projects, only the card to create the first one shows
- [x] Home refreshes like every other page
- [x] The data tests cover the counts per Status Category, including from another Workspace
- [x] The accessibility test covers Home, empty and full, on a phone and a computer

## Notes

- The server already counts Tasks per Status Category to work out Progress.

## Comments

2026-12-26: Built. `src/components/workspace/home.tsx` is Home, and `/docs/components` shows the bar in parts (`StatusCategories`).

- `listProjects` now sends `taskCounts` with each Project: a number for every Status Category, also 0. Home adds up those of the Projects that aren't Archived.
- `useMyTasks` gives the viewer's Tasks, each with its Project and Status. My Tasks uses it too.
- The browser only knows which Tasks are Overdue once it knows the day. Until then, the Overdue card is a quiet one without a number, as high as with one, and the open Tasks card keeps room for its rows. That's why each row there is one line, and a long title is cut off.
- That room is for the Tasks that could be next on any day. What's Overdue where the day is earliest is so for everyone, so the page passes that day along (`earliestDay`).
- When every open Task is Overdue, the open Tasks card says so instead of listing any.
- A card that leads somewhere has one link that covers it, and links to Tasks lie above that one. So its focus outline is around the card, where violet can be seen, and not on orange.
- The number on a card has a new size in `globals.css` (`text-3xl`).
- The "New Project" button is gone from below the Projects, since the sidebar has the same link. Without Projects, it's in the card.
- The page's heading was the Workspace's name. Browser tests that waited for it now look for the heading "Home" and for the name in the switcher.
- For 08: the numbers and the bar in parts are plain elements without motion. The bars of the Projects are those of ticket 06. The Overdue number only comes with the day, so it can't count up from the first paint. When it's more than 0, that card turns from quiet to orange at that moment.
- For 11: the cards are in the grid in `Cards`: two columns from `lg`, one below. The Overdue card always has the same height. The others depend on the data.
- For 13: "the pages before signing in are accessible" failed in 2 of 23 tries here, because the page went elsewhere while it was being checked. It passed 12 of 12 times without this ticket. Those pages have nothing of this ticket, and `/verify-email` sends visitors on to sign in, so that's likely what it is, but it isn't proven.
