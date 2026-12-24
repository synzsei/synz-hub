# 30: Accessibility and phone check

Status: ready-for-human
Slice: 8 Finishing
Blocked by: 28, 29
Spec: [spec.md](../spec.md)

Each ticket should already meet these. This one checks the whole app together.

## Done when

- [x] Every action works by keyboard with a visible focus
- [x] Automated accessibility checks run in the Playwright tests with no serious problems
- [ ] The main flows have been tried with VoiceOver
- [x] Every screen works at 375 pixels wide without sideways scrolling, except the board's columns
- [x] Every list has useful empty, loading and error states

## Comments

2026-12-24: Built, except for VoiceOver, which needs someone at a Mac or an iPhone. Worth trying there: signing in, creating a Task, moving it on the board with the keyboard, writing a Comment with a Mention, and the Inbox. `e2e/accessibility.spec.ts` checks every screen, empty and full, on a phone and a computer. When a screen is added, add it there.
