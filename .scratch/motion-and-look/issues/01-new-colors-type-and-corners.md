# 01: New colors, type and corners on every screen

Status: ready-for-agent
Slice: 1 Look
Blocked by: None (can start immediately)
Spec: [spec.md](../spec.md)

## What to build

Every screen, from signing in to the Trash, shows the new colors, the new typeface and rounder corners, in dark and in light. Layouts stay as they are. This changes the design decisions in one place, so that all later tickets build on them.

## Done when

- [ ] The colors, typeface and corners from the spec are defined once, and no screen uses others
- [ ] Buttons, fields, menus, messages and dialogs use them in all their states
- [ ] The contrast test covers every pair of colors that goes together, in both modes, including text on violet, orange and yellow
- [ ] The switch between device, light and dark still works, and no page flashes in the wrong colors first
- [ ] The page of all components shows the new look
- [ ] The accessibility test passes on every screen, on a phone and a computer

## Notes

- The test that chooses dark or light compares exact background colors, so it changes along.
