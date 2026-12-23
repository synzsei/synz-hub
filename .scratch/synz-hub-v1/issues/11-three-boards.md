# 11: Compare three throwaway boards

Status: resolved
Slice: 3 Visual direction
Blocked by: 01
Spec: [spec.md](../spec.md)

Build three clearly different versions of the board using fake data. The User picks one, or a mix.

## Done when

- [x] Three versions can be opened side by side in light and dark, on desktop and phone sizes
- [x] They differ in layout, type and density, not just color
- [x] Each shows Tasks with Priority, Assignee, Due Date and Overdue, plus an empty column
- [x] Dragging a card shows each version's motion
- [x] The User's choice and the reasons are recorded under Comments below
- [x] The throwaway code is deleted

## Notes

- An agent builds the versions; the decision is the User's.

## Comments

2026-12-24: The User chose **A Workbench**: "Dense rows and quiet lines. The most Tasks on one screen." They gave no reasons of their own. It was also the suggestion, because it shows the most Tasks at once and stays quiet for all-day use. B gave each Status a color with big cards, and C gave active work the room and folded the rest into narrow rails.

The three boards were never on main. They stay on the branch `prototype/11-three-boards`, in `prototype/three-boards.html`, as the source of what 12 builds.
