# 02: Cards, dense panels and what colors mean

Status: resolved
Slice: 1 Look
Blocked by: 01
Spec: [spec.md](../spec.md)

## What to build

Pages are made of cards and panels like in the prototype. The sidebar sits on the page itself. The board's columns, the list's groups, My Tasks and the Inbox are dense panels. A Task's page and the forms before signing in are roomy cards. Overdue, Urgent, due today, Done and the Status Categories each have their color everywhere.

## Done when

- [x] The board, list, My Tasks, Inbox, Members, Trash, Archived, settings, Task and sign-in pages use cards or dense panels as in the prototype
- [x] A board column shows about as many Tasks as it does now without scrolling
- [x] Due today is yellow, Overdue and Urgent are orange, and Done and Progress are green, on every screen
- [x] On the board, Overdue is a clock with the date and Urgent an icon, both with their word for screen readers. Lists show the words
- [x] Each Status is marked with its Status Category's color or stripes
- [x] No color is the only sign of anything
- [x] Everything fits at 375 pixels wide, except the board's columns

## Comments

2026-12-25: Built. `/docs/components` shows the new parts: a dense panel (`Rows`), a part of a page (`SectionCard`) and the marks of the Status Categories (`StatusMark`).

- At 1280 by 800, a column shows 8 whole Tasks that are Urgent, Overdue and assigned, and showed 7 before, when the words took a third line. Five columns still fit beside each other.
- The marks differ in shape too: not started is plain, Active has a dash, Done a check and Canceled stripes. The name is always beside them.
- Due today says "Today" on yellow, also on the board. A Task that's Done or Canceled, or in an archived Project, is never due today, just as it's never Overdue.
- Search results and the Status field have the mark too. The menus that filter, the options of the Status field and the timeline have only names. 05 makes the Status field a menu, which can show the marks.
- Page headings are a step larger, and a Task's title one more.
- Mentions and code have the Selected color, since Comments are now Raised.
