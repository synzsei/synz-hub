# Motion and look

Status: ready-for-agent

Terms in this spec are used exactly as defined in [GLOSSARY.md](../../GLOSSARY.md). It builds on [Synz Hub v1](../synz-hub-v1/spec.md) and replaces the look chosen there in tickets 11 and 12.

Prototype, approved 2026-12-25: https://claude.ai/artifact/EHLMMP99ngDiHWdmDpmbht (private to the User who asked for this). It's throwaway: judge look and feel by it, and don't copy its code.

## Problem Statement

Synz Hub works, but it feels flat and abrupt. Things jump instead of moving: the selected page in the sidebar, a Task that changes Status, a menu that opens, a page that replaces another. When something changes, people have to look for what changed. Waiting shows only the word "Loading…". A Workspace's first page is a plain list of Projects that says nothing about what needs the Member's attention, and the sidebar doesn't lead to it.

## Solution

Give every screen the look of the reference design: near-black or light pages with rounded, softly lit cards, one geometric typeface, and four accent colors that each mean one thing. Screens for reading at a glance get roomy cards. The board, lists and Inbox stay dense.

Things that change move there. A shared background glides between items, menus grow from their button, forms open in place, cards part while one is dragged, and a Task's card grows into its page. It takes about a quarter of a second, without bounce or sound, and nothing moves for people who asked their device for less motion.

A Workspace's first page becomes Home, which shows the Member's open and Overdue Tasks, the spread of Tasks over the Status Categories, and each Project's Progress.

## User Stories

### Look

1. As a Member, I want every screen to share one look, so that the app feels like one product.
2. As a Member, I want the app in dark and in light, following my device unless I choose, so that it suits where I work.
3. As a Member, I want the board, lists and Inbox to stay dense, so that I still see many Tasks at once.
4. As a Member, I want violet to always mean an action, a selection or Active work, so that I know what I can press and where I am.
5. As a Member, I want what's Overdue, Urgent or about to be deleted in orange, so that I notice it first.
6. As a Member, I want what's due today in yellow, so that I can tell it from what's already Overdue.
7. As a Member, I want what's Done in green, so that finished work reads as finished.
8. As a Member who can't tell some colors apart, I want every color to come with a word, icon or pattern, so that I miss nothing.
9. As a Member with low vision, I want all text to have enough contrast in both modes, so that I can read it.
10. As someone signing in or accepting an Invitation, I want those pages to have the same look, so that I know I'm in the right place.

### Motion

11. As a Member, I want the selected background in the sidebar to glide to the page I open, so that I see where I went.
12. As a Member using a mouse, I want a fainter background to follow my pointer over links and rows, so that I see what I'm about to press.
13. As a Member, I want the same glide when I switch between board and list, so that the control feels like one thing.
14. As a Member using the keyboard, I want the background in menus and search to keep up with my keys, so that motion never slows me down.
15. As a Member, I want menus and search to grow from the button I pressed and shrink back into it, so that I know where they came from.
16. As a Member on a phone, I want the menu to grow from its button, so that it works like every other menu.
17. As a Member, I want a form to open in place and push the rest aside, so that I keep my place on the page.
18. As a Member, I want Progress bars and unread counts to change smoothly, so that I notice that they changed.
19. As a Member who asked their device for less motion, I want nothing to move or fade, so that the app doesn't make me unwell.
20. As a Member who works in the app all day, I want motion to be quick and never in my way, so that I can press the next thing before the last one settles.

### Home

21. As a Member, I want the Workspace's first page to be called Home and to be at the top of the sidebar, so that I can always get back to it.
22. As a Member, I want to see how many Overdue Tasks I have, and open them with one click, so that I start with what's late.
23. As a Member, I want to see my open Tasks and the next few that are due, so that I know what to do now.
24. As a Member, I want to see how the Workspace's Tasks are spread over the Status Categories, so that I know how the work is going.
25. As a Member, I want to see each Project's Progress and open the Project, so that I can go where I'm needed.
26. As the Owner of a new Workspace, I want Home to invite me to create the first Project, so that I don't face empty charts.
27. As a Member without Overdue Tasks, I want Home to say so calmly, so that orange keeps its meaning.
28. As a Member, I want Home to make an entrance the first time I open it, and not each time I come back, so that it's pleasant without costing time.

### Board and other people's changes

29. As a Member dragging a Task, I want the cards to part where it would land, so that I know before I let go.
30. As a Member, I want a dropped or put-back Task to glide to its place, so that I don't lose sight of it.
31. As a Member moving a Task by keyboard or with "Move to", I want the same motion, so that every way of moving is as clear.
32. As a Member of a busy Project, I want the board to stay smooth with 500 Tasks, so that motion never costs me speed.
33. As a Member, I want Tasks that others move to glide to their new place, so that I see what changed.
34. As a Member who is dragging or typing, I want others' changes to wait, so that nothing moves under my hands.
35. As a Member, I want Tasks to move between their places when I switch between board and list or change a filter, so that I can follow them.

### From page to page

36. As a Member, I want the sidebar to stay still while the page beside it fades in, so that the app feels steady.
37. As a Member on a slow connection, I want to see the shape of the page while it loads, so that I know what's coming and nothing jumps.
38. As a Member, I want a Task's card to grow into its page and shrink back when I return, so that I never lose my place on the board.
39. As a Member using a screen reader, I want motion and gray shapes to stay silent, so that I only hear what matters.

## Implementation Decisions

### Look

- The app's one stylesheet of design decisions keeps deciding color, type, corners, shadows and timing. Screens use only what it defines.
- Colors, from the prototype, as light and dark:

| Use | Light | Dark |
|---|---|---|
| Page | `#ececf0` | `#0b0b0c` |
| Card, with its lighter corner | `#ffffff` | `#19191b`, from `#222225` |
| Raised: a board card, a Comment | `#f3f3f6` | `#28282c` |
| Selected | `#e3e3ea` | `#34343a` |
| Text / quiet text | `#17171a` / `#5c5c66` | `#f4f4f5` / `#a6a6ae` |
| Line / a field's edge | `#dcdce3` / `#83838d` | `#2e2e33` / `#75757f` |
| Violet, and text on it | `#6246e5`, `#ffffff` | `#9d8aff`, `#120c2e` |
| Green | `#12805a` | `#2edb8f` |
| Orange as text | `#b8330d` | `#ff7f5c` |
| Orange as a surface, and text on it | `#ff5a2e`, `#1a0800` | the same |
| Yellow as a surface, and text on it | `#ffe03d`, `#1c1800` | the same |

- Violet is for actions, selection and Active. Green is for Done and Progress. Orange is for Overdue, Urgent and deleting. Yellow is only for due today. Gray is Not started, and gray stripes are Canceled. The colors of Projects stay as they are, always as a dot beside a name.
- The typeface is Urbanist, for everything.
- Corners: about 28 px for roomy cards, 20 px for dense panels, 14 px for board cards, 12 px for buttons and selected backgrounds.
- On the board, Overdue shows as a clock with the date and Urgent as its icon, because the columns are narrow. Both keep their word for screen readers. Lists show the words.

### Motion

- Motion for React does what moves within a page. It was planned in v1 but never installed. React's own view transitions aren't used from page to page (decided 2026-12-26). While one runs, presses on the page are lost and the next page has to wait, as ticket 11 measured. Pages fade in plainly instead, and what moves between them is a copy.
- Everything but Home's entrance settles in about 250 ms without overshoot. From the prototype: a spring with stiffness 360, damping 32 and mass 0.6. Moving through a menu or search results by keyboard takes about half as long.
- The time is decided in one place, for CSS and scripts alike, as it is now.
- Less motion means none. Motion's own setting for this only stops what changes place or size and still lets things fade, so the app has to turn off the rest itself.
- One shared part makes a background glide between the items of a group, for what's selected and for what's under the pointer. It's used everywhere, and is on the page of all components.
- What's selected or current is still marked for screen readers as it is now. The gliding background is only decoration.
- Motion never delays an action, moves the focus or keeps anything from being pressed. Something that's interrupted continues from where it is.

### Home

- Home has the Workspace's own address, as its first page does now. It comes first in the sidebar.
- The list of Projects that the server sends gains the number of Tasks in each Status Category. The server already counts them for Progress. Home adds them up, leaving out Archived Projects. No new address or table is needed.
- The Member's own open and Overdue Tasks come from the data behind My Tasks. Overdue depends on the viewer's own day, so it's decided in the browser.
- The Overdue card opens My Tasks filtered to Overdue, the open Tasks card opens My Tasks, and a Project opens its Tasks. The Status Category card doesn't lead anywhere, because no screen lists every Task of a Workspace.
- The layout is fixed: no rearranging and no hiding of cards.
- The entrance plays the first time Home opens after loading the app. From the prototype: a spring with stiffness 210, damping 19 and mass 1, each card 70 ms after the last, with numbers counting up and bars filling.

### Board and other people's changes

- Only cards on or near the screen are measured and moved. This is what makes parting possible with 500 Tasks, which v1's ticket 12 decided against.
- If the existing test with 500 Tasks can't pass with its present limits, the line that shows the landing spot stays and only the drop is animated.
- Others' changes wait while a Task is held or someone is typing, and show together right after. What the dragging already does when the held Task or its Status is deleted stays the same.

### From page to page

- Each page shows gray shapes like itself while it loads, instead of "Loading…". Screen readers still hear that it's loading, once.
- A Task's card growing into its page only works if that page, or gray shapes that stand in for it, can show at the click. If it can't, the page fades in as any other. It's a copy of the card and its title that grows, among the gray shapes, instead of a view transition (decided 2026-12-26). So everything can be pressed from the start.
- The link from a Task's page to its Project leads back to the Project as it was left: with the filters and the sort it had, and as the board or list it was (decided 2026-12-26). Moving the Task to the Trash leads there too. A Task that was opened from anywhere else, such as search, the Inbox or a link, leads to its Project without filters.
- On the way back, a Task's page shrinks into its card wherever that is now, also after its Status or the sorted field has changed (decided 2026-12-26). If a filter leaves the Task out, the page fades as any other.
- With the browser's own back button, a page only fades in, and a Task's page doesn't shrink into its card. That's accepted.

## Testing Decisions

- A good test here checks what someone sees or can do: where a thing ends up, that it's readable, that it can be reached by keyboard, and that nothing moves with less motion. It doesn't check springs, durations or how something is animated in between.
- No new kinds of tests are needed. Three existing ones carry this:
  - **The browser tests** are the main one. The accessibility test already visits every screen, empty and full, on a phone and a computer, and gains Home and any new state. The test for less motion checks one button today and grows to cover a menu, the sidebar, the board and going to another page. The board tests cover every way of moving, and the test with 500 Tasks keeps its limits. The refresh test covers others' changes, and gains waiting while dragging.
  - **The contrast test** of the colors gains every new pair.
  - **The tests of the Project data against a real database** gain the counts per Status Category, next to those for Progress. They include trashed Tasks, Archived Projects and another Workspace.
- As in v1, purely visual components have no tests of their own.

## Out of Scope

- A calendar, time tracking, mood tracking and any other feature seen in the reference design
- Sound
- Rearranging or hiding Home's cards
- A screen that lists every Task of a Workspace
- Charts over time, which need history that isn't kept in that form
- The look of emails
- Changing the colors people can choose for a Project

## Further Notes

These details weren't discussed. Each is a small default that is cheap to change before its ticket starts.

1. "Typing" ends when the field loses focus, its form is sent, or no key is pressed for 5 seconds. So a page never stays out of date for long. If pressing something takes the focus, what waited shows once that press is over, or the press would miss.
2. The open Tasks card shows the next five by Due Date that aren't Overdue. Those without a Due Date come last.
3. If Home has no Overdue Tasks to show, its card is a quiet one instead of orange.
4. Gray shapes breathe slowly. With less motion they're still.
5. A Workspace where every Project is Archived shows Home as if it had none.
6. "Move to" and a Task's Status, Assignee and Priority become menus, as in the prototype. Choices inside forms, and the sort, stay the browser's own lists, which phones show best.
