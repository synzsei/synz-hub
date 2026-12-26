# 13: Check motion and look together

Status: ready-for-agent
Slice: 6 Finishing
Blocked by: 04, 05, 06, 08, 10, 12
Spec: [spec.md](../spec.md)

## What to build

Everything above, checked as one: on phones, by keyboard, in both modes and with less motion. What's no longer used is removed.

## Done when

- [x] The test for less motion covers the sidebar, a menu, the board, Home and going to another page
- [x] The accessibility test passes on every screen, on a phone and a computer, in both modes
- [x] The test with 500 Tasks passes
- [x] The page of all components shows every new part in all its states
- [x] Libraries and styles that nothing uses any more are gone
- [x] The size of the JavaScript that the board loads is noted under Comments, from before and after
- [ ] The User has tried it on their own computer and phone, and compared it with the prototype

## Notes

- The last point needs the User.

## Comments

2026-12-26: Built, except for the last box, which is for the User. That's why this isn't resolved yet.

### For the User to try

Open the prototype next to the app: https://claude.ai/artifact/EHLMMP99ngDiHWdmDpmbht. Only you can open it, signed in to Claude. No one compared the app with it while building.

For the app, run `pnpm install` and `pnpm dev` on this branch. For the phone, use the preview that Vercel makes of the pull request.

On a computer, about 5 minutes:

1. Load Home, and watch its entrance. Then go to other pages with the sidebar, and move the mouse along it.
2. On a board, drag a Task between others, and into another column. Do it once more by keyboard: Space, the arrow keys, Space.
3. Filter and sort the board, open a Task, and go back with the link to its Project. The page shrinks into the card, and the filters are still there. Then do it again, but change the Status before you go back: the page shrinks to where the card was, and the card goes on to its new column.
4. Open a menu, search with Ctrl+K or ⌘K, and edit a description.
5. Have the board open in two windows. Move a Task in one, and watch the other.
6. Do some of it in the other mode, and with less motion turned on in your device's settings.

On a phone, about 3 minutes: open the menu, hold a Task and drag it, scroll the board sideways, open a Task and go back, once also after changing its Status, and edit something.

What to decide there. Each stays as it is unless you say so:

- On a phone, the menu lies over the page (05).
- Questions to confirm something appear at once, without growing (05).
- Edit puts the cursor in the field, so a phone may open its keyboard (06).
- Home has no "New Project" button below its Projects, because the sidebar has the link (07).

### Fixed in the app

- **Filters are kept when going back from a Task**, as the User decided. That goes for the sort too, also after loading the Task again. The page shrinks into its card there as well. From search, the Inbox or a link, the way back is the whole Project, as before.
- **Filters chosen quickly are all kept.** The second one could undo the first, because Next.js notices a new address a moment later. Older than this spec.
- **A form sent while the app still starts is sent once it has started.** The browser used to send it by itself, which loaded the page again and lost what was filled in. Older than this spec. This is why the test that deletes an account with only Google was unreliable.
- **Ctrl+K works while the app still starts.** The browser opened its own search instead.
- **A verification link that's opened again leads straight to sign in.** The page was empty for a moment and then loaded a second time. This is why the test of the pages before signing in was unreliable.
- A Notification keeps its lines on a phone when its button goes. The room is only given back when the page is opened anew.
- Browsers that can't show Home's numbers counting up show the plain number instead of none. No such browser was at hand to try it: only the compiled CSS was checked.
- On your account, the links to Workspaces that hold back deleting it were too close together to tap.

### Tests

- Two tests measured too early, and the app was right: "nothing moves" pressed a key before the first result was marked, and "share a menu" looked while the last menu was still closing. Both now wait for that. The tests that had been unreliable, with the one for Ctrl+K, then passed 25 times each without a retry.
- The test for less motion now also moves a Task, opens it and goes back, and opens Home. It notes everything that moves in the browser, not only what the app starts itself.
- The accessibility test now checks a phone in both modes, where it was only one. New in it: choosing between Workspaces, your account with two of them, an Invitation, a broken verification link and a Task that isn't there.
- New: others' changes wait while a finger holds a Task (20 of 20 passed).

### Removed

- `tw-animate-css` and `shadcn`, two libraries of styles. The compiled CSS with and without them differs only in classes that nothing uses, and in how a few states are written, which work the same.
- The vertical kind of `Separator`, the only thing that needed `shadcn`. Nothing used it.
- Nothing else: every other library, component, export and CSS variable is used. `components.json` stays. It's only the settings for adding components with the `shadcn` command, which doesn't need the library.

### Numbers

- The board's JavaScript, sent compressed. Tickets 10 to 12 only noted what's in the page itself:

  | | Before this spec | After |
  | --- | --- | --- |
  | In the page | 429.5 kB (23 files) | 451.0 kB (26 files) |
  | Loaded afterwards, for the shapes of other pages | none | 74.7 kB (10 files) |
  | In all | 429.5 kB | 525.7 kB |

- Dragging with 500 Tasks: typical 17 ms, worst 33 ms (3 runs).

### Left as it was

- **A Task held by keyboard can disappear from the board.** Older than this spec: it's the same on c6158c2. Pick up a card with Space and move it to another column with the arrow keys, while someone else deletes that Status. The card is in no column until another one is picked up or the page is loaded again. `held` in `task-board.tsx` still puts it under the Status that's gone. The card had the focus and is gone with it, so no key can let go of it.
- Other pages that lead on by themselves, such as `/` and `/sign-in` for someone who's signed in, still show gray shapes first and load twice. Next.js does that with pages that are sent in parts. Older than this spec, and nothing that someone typed can be lost.

2026-12-26, after the review: A review of the whole branch read the code against the spec and against how this repo is written. What it found is fixed, except where it says so below. The list for the User has one thing more: changing the Status before going back.

- Faults, each seen in a failing test first. Details are under the tickets: a press right after typing that missed, search that counted as typing, and old data on a kept page (10), a Task that others moved while it was held, and the focus after a hidden Status (09), and the lower part of a form that couldn't be pressed (06).
- "A form sent while the app still starts is sent once it has started" wasn't true of every form. A new Task, Project, Workspace, Invitation or Comment was sent as if it were empty, also when it was sent after the start but typed before it. Now it's sent as it shows. `sign-in.spec.ts` has a test.
- After a change of Status or of the sorted field, the page shrinks into its card too (12). The start page and the pages before signing in have gray shapes (11).
- The box about the page of all components was ticked too early: the card that grows wasn't on it. It is now, with a made-up card.
- Two browser tests counted how often something moved in between, which the spec says tests don't do. Those two lines are gone.
- What was written twice is shared now, and alike names are apart. Two things stay double. The proxy and the page both send someone who opens an old verification link to sign in, because the page still has to when a session has ended, and the address already comes from one place. And five browser tests look at every frame with their own loop, because each looks at something else and only the loop is the same.
- Numbers of the finished code, sent compressed: 454.1 kB of JavaScript in the board's page (26 files) and 79.8 kB afterwards (10 files), so 533.9 kB in all. Before the review it was 525.7 kB. Dragging with 500 Tasks: typical 17 ms, worst 17 ms (4 runs).
- All 104 browser tests passed without a retry.
