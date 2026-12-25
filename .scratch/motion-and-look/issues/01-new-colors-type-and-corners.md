# 01: New colors, type and corners on every screen

Status: resolved
Slice: 1 Look
Blocked by: None (can start immediately)
Spec: [spec.md](../spec.md)

## What to build

Every screen, from signing in to the Trash, shows the new colors, the new typeface and rounder corners, in dark and in light. Layouts stay as they are. This changes the design decisions in one place, so that all later tickets build on them.

## Done when

- [x] The colors, typeface and corners from the spec are defined once, and no screen uses others
- [x] Buttons, fields, menus, messages and dialogs use them in all their states
- [x] The contrast test covers every pair of colors that goes together, in both modes, including text on violet, orange and yellow
- [x] The switch between device, light and dark still works, and no page flashes in the wrong colors first
- [x] The page of all components shows the new look
- [x] The accessibility test passes on every screen, on a phone and a computer

## Notes

- The test that chooses dark or light compares exact background colors, so it changes along.

## Comments

2026-12-25: Built. `src/app/globals.css` decides it all, and `/docs/components` shows it.

- All colors from the spec are defined, also those that no screen uses yet: green (`done`), orange as a surface (`destructive-surface`) and yellow (`today`). 02 puts them to use, so Progress is still violet.
- `muted` is the spec's Raised and `accent` is its Selected.
- Not in the spec: violet under the pointer, which is violet mixed with 12% of the text's color, the shadow and what dims the page behind a dialog. The last two are the prototype's. Code and Mentions among text have corners of 6 px, also from the prototype, because 12 px would make them round.
- The faint red behind problems is gone. They have an orange edge and text on a card.
- Urbanist is smaller than the last typeface at the same size, so text is about 1 px larger and a step heavier, with less space between lines. Rows are about as high as before.
- Code that Members write stays in the device's own monospaced typeface.
- For 02: Comments don't have the Raised color yet. Code and Mentions have it, so they need another one once Comments do.
- The timing stays at 90 ms until 03.
- The accessibility test sometimes failed when a color's change was cut short while it waited for it. It now takes that as finished.
